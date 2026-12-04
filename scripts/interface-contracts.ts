/**
 * interface-contracts — the cross-system contract registry (THR-717).
 *
 * The systems inventory answers "does subsystem X exist?"; codesight answers
 * "who imports file Y?". Neither answers **"which cross-system contracts does X
 * participate in, and do they still function?"** — which is precisely where
 * features leak: a producer keeps writing data whose consumer was rewritten
 * away, the tests still assert the write, and the game silently loses richness.
 * The 2026-07-23 attachment audit found five such contracts in one subsystem,
 * all invisible to tests, typecheck, and playtests.
 *
 * This file is the source of truth for contract rows. `generate-interface-map.ts`
 * reads it, classifies liveness, and emits `Docs/canon/interface-map.generated.md`.
 *
 * ## The invariant: classification is DOWNGRADE-ONLY
 *
 * Static analysis can prove a contract dead. It can never prove one alive. Both
 * headline leaks below would have been re-badged LIVE by a naive
 * "write site exists AND read site exists → LIVE" rule:
 *
 *   - `domainContributions` greps green everywhere, but every catalog writes `{}`
 *     — the deadness is *value-level*, invisible to symbol matching.
 *   - `modifiers` has a genuine production reader (`visibility.ts`) that only
 *     ever asks for `los_range` — the deadness is *argument-level*.
 *
 * So 🟢 LIVE is never auto-assigned. A row shows LIVE only from `verifiedLive`
 * (a dated human verification carrying its evidence); the best a mechanically
 * passing row can show is UNVERIFIED-OK. `badgeOverride` pins a row LEAKED when
 * a production read site exists but does not count — display-only readers
 * (tooltips) and documented-dead components. (The standing example used to be
 * `AgentDetailPanel.tsx`; THR-1492 deleted it, which is the disposition a
 * documented-dead component is supposed to reach.)
 *
 * ## The ratchet
 *
 * Any contract classified LEAKED must carry a `deferralTicket` (or a
 * `badgeOverride` naming one). The generator exits non-zero otherwise, which is
 * what turns CI red — the freshness diff alone would happily pass an executor
 * who kills a read site and commits the regenerated, now-LEAKED map.
 *
 * Seeded from the hand-audited rows in `Docs/canon/interface-map.md`. Every row
 * here was grep-verified on 2026-07-23; none is a transcribed intention.
 */

import { SUBSYSTEM_NAMES } from './subsystems-registry.ts';

/** How a contract is carried across the subsystem boundary. */
export type MechanismKind = 'node-prop' | 'edge-prop' | 'function' | 'event' | 'trace';

/**
 * Badges a row can carry. LIVE is never assigned mechanically — see the header.
 *
 * `HOLLOW` is the content-claims class and is **pin-only**: it arrives solely
 * through `badgeOverride`, never from a mechanical check. That is not a gap, it is
 * the class's shape — a hollow claim is interface text naming a simulation object
 * with no referent, and symbol matching cannot see the absence of a referent it was
 * never told to look for. Its population is measured where the referents live, by
 * `check:chip-anchors` (clause 2 plus the `--baseline` ratchet over the chips that
 * declare none), at template rather than contract granularity.
 *
 * **Defined by pointer, not here.** The definition is the UL entry
 * `claim-without-anchor` (`Docs/ubiquitous-language/Process.md`, alias
 * *Law 56-hollow*, already in-tree at `src/types/unifiedAction.ts`); UI Law 56 is the
 * rule it violates. Single authority + pointers — this registry must never carry a
 * second definition of it (THR-1212 absorbed ruling 3, THR-1316).
 */
export type ContractBadge = 'LIVE' | 'PARTIAL' | 'LEAKED' | 'UNWIRED' | 'UNVERIFIED-OK' | 'HOLLOW';

/**
 * Badges that must carry a remediation ticket or fail the build.
 *
 * LEAKED is the historical member; HOLLOW joins it because a claim the player can
 * read and nothing backs is a released defect of the same severity, not a lesser
 * one. Structurally `badgeOverride` already requires a ticket, so a pinned HOLLOW
 * cannot arrive without one — this constant states the rule anyway, so a future
 * mechanical assignment path inherits the ratchet instead of quietly escaping it.
 */
export const TICKETED_BADGES: readonly ContractBadge[] = ['LEAKED', 'HOLLOW'];

export interface Contract {
  /** Stable kebab-case id; also the anchor in the generated doc. */
  id: string;
  /** Subsystem that writes. Must appear in SUBSYSTEM_NAMES. */
  producerSystem: string;
  /** Subsystem that reads. Must appear in SUBSYSTEM_NAMES. */
  consumerSystem: string;
  /** Design intent, in UL terms where possible — what the player would lose. */
  intent: string;
  /**
   * UL entries this contract relates. Optional in v1 (no UL-lookup tax on
   * seeding); required from the first UL-dashboard integration onward.
   */
  ulTerms?: string[];
  mechanism: {
    kind: MechanismKind;
    /**
     * Symbols to grep. Matched **word-boundary-anchored** — bare `grants`
     * collides with `grantsActionIds` / `grantsTraitWhileHeld` and would
     * manufacture phantom read sites (the THR-614 seam-2 error class).
     */
    symbols: string[];
    /**
     * Module implementing the contract, repo-relative. When set, Tier 1 checks
     * it has at least one production importer; zero importers → LEAKED.
     */
    module?: string;
  };
  /** Expected write locations (informational — the generator verifies). */
  writeSites: string[];
  /** Expected read locations (informational — the generator verifies). */
  readSites: string[];
  /** The only route to 🟢 LIVE. Dated human verification with its evidence. */
  verifiedLive?: { date: string; evidence: string };
  /**
   * Pin a row LEAKED despite a passing mechanical check — for display-only
   * readers and documented-dead components. Carries its own ticket.
   */
  badgeOverride?: { badge: 'LEAKED' | 'PARTIAL' | 'HOLLOW'; reason: string; deferralTicket: string };
  /** Remediation ticket for a known-LEAKED row. Required, or the build fails. */
  deferralTicket?: string;
}

const AUDIT_EVIDENCE =
  'Docs/plans/2026-07-23-system-interface-map.md § Audit findings (manual audit + independent cold-context review, both grep-verified)';

/** Subsystem name constants, so a typo is a compile error rather than a silent unmatched row. */
const ATTACHMENTS = 'Attachments, Items & Possessions';
const AMBITIONS = 'Ambitions & Undertakings';
const ENCOUNTERS = 'Encounters & Dilemmas';
const COMPANIES = 'Companies & Group Travel';
const FACTIONS = 'Factions & Succession';
const NARRATIVE = 'Attention, Chronicle & Narrative';
const QUINTESSENCE = 'Spheres & Quintessence';
const ECONOMY = 'Mortal Economy & Prosperity';
const RUINS = 'Ruins, Clues & Delves';
const TRAITS = 'Personality & Emergent Traits';
const PROGRESSION = 'Ascendant Beats & Progression';
const OMENS = 'Omens & Atmospheric Pressure';
const DIAGNOSTICS = 'Diagnostics & Incident Capture';
const WORLDGEN = 'World Generation, Terrain & Places';
const CULTURE = 'Culture';
const DOOM = 'Doom Clock & Journey';

export const CONTRACTS: readonly Contract[] = [
  // -- World Generation -> the map (THR-1155) -------------------------------
  // The failure this row exists to make impossible: the world kept one geography
  // and the map drew another. `worldSeed` minted `region` nodes from a flood-fill
  // partition while `hexGrid` ran a watershed for the renderer, and `gameInit`
  // reconciled the two by list position - an index join between two different
  // partitions, so the name a player read over a mountain range belonged to
  // whichever unrelated cluster shared its position in a list. One detector now,
  // one set of nodes, and every surface reads a projection of them.
  {
    id: 'area-partition-to-map',
    producerSystem: WORLDGEN,
    consumerSystem: WORLDGEN,
    intent:
      'There is one geography. `worldSeed` stamps every land hex with the Area that holds it, and every surface that draws or resolves an Area reads a projection of those nodes - never a second partition of its own.',
    ulTerms: ['Area'],
    // The contract is a NEGATIVE first: no module may detect regions for itself.
    // `detectRegionsBorderCost` has exactly two callers - `hexGrid`, which hands its
    // clusters to the mint, and `worldSeed`, which falls back to it when handed none.
    // The flood-fill `detectRegions` that was the second detector is deleted rather
    // than deprecated: a spare detector nobody calls is how the two grew apart.
    mechanism: {
      kind: 'module-export',
      symbols: ['buildAreaProjection', 'ensureAreaProjection', 'detectRegionsBorderCost'],
      module: 'src/engine/areaProjection.ts',
    },
    writeSites: [
      'src/engine/worldSeed.ts',
      'src/engine/regionDetection.ts',
    ],
    readSites: [
      'src/engine/areaProjection.ts',
      'src/engine/simulationRuntime.ts',
      'src/engine/effectScope.ts',
      'src/engine/regionLabels.ts',
      'src/engine/hexRegion.ts',
      'src/components/HexMapV2/scene/GeoBorderMesh.ts',
      'src/components/Game/hooks/useSimulation.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1155 slice 1. Measured on `main` before the change: the flood-fill left 22-198 land hexes with no region across seeds 42/99/7 at all four map sizes, and the watershed left 0-24 - so BOTH partitions had holes, in different places, and `gameInit` joined them by list position. Two defects surfaced on the way and are fixed here rather than filed. (1) The watershed split pass never pruned `hexSet`, so a later chunk BFS re-collected an earlier chunk hexes and listed them twice: 147 hexes in two clusters on a seed-42 medium world, 1735 in two or three on an epic one, which inflated every split region hexes.length, its label-size gate and its Area hexCount. (2) `edgeBorderCost` read `geoParams.elevation` unguarded, which only became reachable from fixture tiles once the watershed was the one detector. Coverage is asserted on GENERATED worlds, never a fixture, because the holes were a property of real terrain - islands no province capital sat on - and a hand-built grid would not have had one. The controlled arm builds exactly such an island and confirms the nearest-cluster fill is what closes it, not the assertion. `effectScope('region')` was a radius-4 disc around the caster and is now real Area membership, tested against a fixture where the two answers disagree in both directions. Tests: `src/engine/__tests__/worldSeed.areas.test.ts` (16), `effectScope.region.test.ts` (3), `GeoBorderMesh.test.ts` (6), `RegionLabelOverlay.area.test.tsx` (3), `regionLabels.test.ts` (17). Full suite 19855 green; heavy lane 202 green; 30-tick seed-42 smoke reached tick 30, 495 agents, 61 events.",
    },
  },
  // -- The Realms' holdings -> the political map (THR-1155 slice 2) ----------
  // The failure this row exists to make impossible: the red border could not move.
  // It was drawn from `RegionData.hexDomainId`, a per-hex stamp written once at
  // worldgen, so a nation's extent on screen was a picture of a decision taken
  // before tick 0 — and no runtime writer of a faction `controls` edge could have
  // changed it even if one had existed. The border is a projection of the towns
  // Realms hold now, owned by `SimulationRuntime` and rebuilt on
  // `structuralCacheVersion`, with a fingerprint belt so a writer that forgets to
  // bump is traced rather than silently stale.
  {
    id: 'realm-holdings-to-political-map',
    producerSystem: FACTIONS,
    consumerSystem: WORLDGEN,
    intent:
      "The political map is derived, never stored. Every surface that draws or resolves a Realm's extent reads one projection of the `controls` edges it holds, so a town changing hands moves the border and nothing can hold a second per-hex political truth.",
    ulTerms: ['Realm', 'Faction', 'Location'],
    // The contract is a NEGATIVE first: no module may store a per-hex realm stamp.
    // `buildRealmProjection` is the only function that answers which Realm claims a
    // hex, and `ensureRealmProjection` is the only way to reach it.
    mechanism: {
      kind: 'module-export',
      symbols: [
        'buildRealmProjection',
        'ensureRealmProjection',
        'fingerprintFactionControls',
        // The producer half's symbol. A Realm's seat is edge-internal data and
        // `stampRealmSeat` is its only writer — worldgen stamps it, and the guild-hall
        // reconciliation pass re-stamps it when the town it chose loses its edge. Named
        // here so this contract's write side is a real grep rather than an assertion.
        'stampRealmSeat',
      ],
      module: 'src/engine/realmProjection.ts',
    },
    writeSites: [
      'src/engine/worldSeed.ts',
      'src/engine/seedLivingWorld.ts',
      // THR-1155 slice 2 step 3: the first *runtime* writer this contract has ever had.
      // Until conquest, every faction `controls` edge was written before tick 0 and the
      // projection could only ever be rebuilt from a world that never changed.
      'src/engine/battleAftermath.ts',
      // THR-1155 slice 2 step 6: the *second* runtime writer, and the older of the two.
      // `seedMonsterFaction` has minted a faction -> lair `controls` edge since long
      // before the projection existed; `lairEscalation` calls it on the legendary tier
      // upgrade and now bumps for it. Found by the participation tripwire below, not by
      // anything the escalation path could have shown on its own.
      'src/engine/monsterFactionSeed.ts',
      'src/engine/lairEscalation.ts',
      // THR-1932: the projection now also carries `crownOf`, derived from `sworn_to`;
      // the crown is that edge's only writer.
      'src/engine/crown.ts',
    ],
    readSites: [
      'src/engine/realmProjection.ts',
      'src/engine/simulationRuntime.ts',
      'src/engine/regionLabels.ts',
      // THR-1155 slice 2 step 6 — the point reader and the two surfaces that render it.
      // `realmHolder` stands to this contract as `hexRegion` does to the Area's: the
      // projection is the partition the map draws, `getLocationHolder` is the one-place
      // question a sheet asks, and both read the same edges so they cannot disagree.
      'src/engine/realmHolder.ts',
      'src/components/shared/HeldByLine.tsx',
      'src/engine/views/subjects/placeRows.ts',
      'src/engine/views/subjects/landProse.ts',
      'src/engine/views/subjects/factionRows.ts',
      'scripts/realm-census.ts',
      'src/components/HexMapV2/scene/BorderMesh.ts',
      'src/components/HexMapV2/scene/CapitalMarkers.ts',
      'src/components/HexMapV2/scene/GeoBorderMesh.ts',
      'src/components/Game/hooks/useSimulation.ts',
      'src/debug-bridge.ts',
      // THR-1902: `map.realmInk` reads the projection to give each Realm its holder's
      // heraldic index; the border, seat dots and capital rings take that ink.
      'src/engine/views/map/realmInk.ts',
    ],
    verifiedLive: {
      date: '2026-09-11',
      evidence:
        "THR-1155 slice 2 step 2. Measured live on a generated seed-42 medium world: three Realms claim 375 of 768 tiles (180 / 60 / 135 hexes from 17 / 10 / 6 held towns) and 393 tiles are unclaimed — water and wilderness, which the old domain stamp had no way to express. Retargeting one `controls` edge (loc_10, faction_1 -> faction_0) and bumping moved 17 hexes of border in the next read (60 -> 43 and 180 -> 197) with `builtAt` advancing 0 -> 1: the first time the political map has ever moved. The belt is falsified, not assumed — a sibling test moves the same edge WITHOUT `touchStructure` and asserts the rebuild traces `reason: 'fingerprint'`, and a third asserts a mortal's `controlType: 'strategic'` edge does not move the fingerprint at all, so a stance never rebuilds the border (THR-1448 owns that question). One defect surfaced on the way and is fixed here rather than filed: `stampRealmSeat` cleared a stale seat through `graph.updateEdge`, which MERGES properties (`graph.ts:208`), so `delete properties.role` was undone on the way in and a re-seated Realm carried `role: 'seat'` on two edges — the projection then reported whichever edge order visited last. Cleared in place now, as `phaseSchismResolution` does, with a test that re-seats onto a city and asserts exactly one seat edge. The province border tier and `borders_province` are deleted, not hidden: *draw only what is held*. Tests: `src/engine/__tests__/realmProjection.test.ts` (12), `BorderMesh.test.ts` (12), `RegionLabelOverlay.realm.test.tsx` (4), `regionLabels.test.ts` (18), `GeoBorderMesh.test.ts` (6). Full suite 1215 files / 19888 green; heavy lane 30 files / 202 green; 30-tick seed-42 smoke reached tick 30, 488 agents, 67 events. **Step 3 (conquest) gives this contract its first runtime writer.** `applyConquestOrVacuum` (`battleAftermath.ts`) retargets the faction `controls` edge at a sacked town to the victor's Realm, `touchStructure`s, and re-stamps BOTH courts — the seat rides on the edge, so the naive retarget handed the loser's capital to the victor (measured at step 2: faction_0's seat became loc_10 and faction_1's went null). Entered at the real `phaseBattleTick(state, runtime)`, the projection rebuilds with `reason: 'version'`; the same arm with the runtime withheld rebuilds with `reason: 'fingerprint'`, which is how the threading is proven load-bearing rather than decorative. The four dead `controlled_by` reads are swept onto `controls` and the type stays unregistered — its only writer was a test fixture, and the typecheck ratchet fell 5 when they went, because every one of them was itself a type error. Tests: `src/engine/__tests__/battleAftermath.conquest.test.ts` (13). **Step 6 (the reporting surface) closes the contract on both sides.** A participation tripwire (`factionControls.participation.test.ts`) enumerates every production module under `src/engine` that names the `controls` literal and mutates an edge — 14 of them — and holds a classified disposition for each; an unclassified module fails the test. It caught a writer nobody had counted: `lairEscalation`'s legendary tier upgrade calls `seedMonsterFaction`, which writes a faction -> lair `controls` edge, and the pass bumped only for clearings and reinfestations — so a monster faction taking a lair left the border one rebuild late and the belt firing. Fixed here; the arm primes the projection, drives the real phase, and asserts ['version','version'], falsifying to ['version','fingerprint'] when the bump is removed. On the read side, `getLocationHolder` is the point reader and `HeldByLine` the one rendering of it, on the location profile and the hex chronicle; the faction sheet names a Realm by its headword (the chip read the raw `political` key) and names the town its court sits in. A generated-world arm walks every Location the projection reports held and asserts its sheet names the same Realm — 33 checked, 0 disagreements, which is the headless form of *the sheet and the border cannot drift*. The census instrument reports the political map's shape: realms 3 / domains 3, 40 domain locations, 33 held by their own Realm, 7 ceded to an authored faction at its hall, 0 unheld. Tests: `factionControls.participation.test.ts` (5), `scripts/__tests__/realm-census.test.ts` (8), `HeldByLine.test.tsx` (9), `FactionSheet.realm.test.tsx` (6), plus 4 chronicle and 3 location-profile arms. **Slice 3 part 1 adds the contract's third reader, and the first outside the map.** The `$realm` scene sentinel (`encounterAftermath.ts`) binds a faction-kind aftermath effect field to the Realm claiming the acting agent's hex, read from this same projection through a lazy thunk on `AftermathSceneRefs` — lazy because `ensureRealmProjection` fingerprints every faction `controls` edge per call and almost no effect carries a `$realm`. Reading the projection rather than `getLocationHolder` is the load-bearing choice: a Location's holder may be a guild, an order or a monster faction and the projection contains Realms only, so the map CANNOT return a non-Realm where the point reader would need a remembered `factionClass` filter to be safe. Agreement is asserted rather than assumed, and over a generated world rather than a fixture: a seed-42 medium arm stands a probe at every town the projection reports a Realm holding and checks the sentinel binds that Realm — 33 of 33, 0 disagreements, joining the step-6 sheet arm on the same population so all three readers are pinned to one source. Falsified at 4-of-14 red with `resolveSceneRealm` neutered; the guild, kind-gate and unclaimed-ground arms stay green because they assert UNBOUND, which is what the perturbation produces. Tests: `src/engine/__tests__/encounterAftermath-realm-area-sentinels.test.ts` (14).",
    },
  },
  // ── Diagnostics & Incident Capture → the incident snapshot (THR-1134) ─────
  // This chain was ⚪ UNAUDITED: `tickHealthMonitor` has run unconditionally every
  // tick since it was written, keeping a hundred health reports and a hundred crash
  // entries *with stacks*, and in production nothing could read any of it — the whole
  // debug bridge sits behind `if (import.meta.env.DEV)`. A producer writing every
  // tick to a consumer that cannot exist is this map's headline failure shape, and
  // these rows close it by shipping the reader.
  {
    id: 'tick-health-to-incident-bundle',
    producerSystem: DIAGNOSTICS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'When the world looks wrong, the engine has already written down what it caught — so the player can hand that record to someone who can read it, instead of describing a screenshot.',
    mechanism: {
      kind: 'function',
      symbols: ['getHealthLog', 'getCrashLog', 'getLatestReport', 'exportDiagnostics'],
      module: 'src/engine/tickHealthMonitor.ts',
    },
    writeSites: [
      'src/engine/tickHealthMonitor.ts',
      'src/engine/orchestrator.ts',
    ],
    readSites: [
      'src/engine/incidentBundle.ts',
      'src/components/Game/GameView.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. Before this change the health log, the crash log and `stateMetrics` had exactly one consumer between them — the DEV-gated debug bridge — so on the deployed build every one of them was a write with no possible reader. Three read sites now ship in production: `incidentBundle.health` (log + crash log verbatim), `incidentBundle.census` (`exportDiagnostics(state)`), and `GameView`'s crash-prompt effect, which reads `getCrashLog().length` to raise the one toast that tells the player the door exists. `exportDiagnostics` was additionally invoked with no argument at `debug-bridge.ts:1711`, so its `stateMetrics` block had been `null` on every export since the bridge was written; it now receives the registered state. Non-vacuous by `src/engine/__tests__/incidentBundle.test.ts` — the census-section arm spies `exportDiagnostics` into throwing and asserts the section ships as `{ error }` with `failedSections` naming it and every sibling intact, which fails if the bundle stops calling it at all.",
    },
  },
  {
    id: 'incident-recorder-to-bundle',
    producerSystem: DIAGNOSTICS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'A wrong-looking world is noticed long after its cause; the recorder keeps far more history than the hundred events the UI shows, so the cause is still in the file.',
    mechanism: {
      kind: 'function',
      symbols: ['recordTick', 'getRecordedEvents', 'getRecordedMetrics', 'getIncidentRecorderStats'],
      module: 'src/engine/incidentRecorder.ts',
    },
    writeSites: [
      'src/engine/orchestrator.ts',
      'src/engine/simulationRuntime.ts',
    ],
    readSites: [
      'src/engine/incidentBundle.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. `recordTick` is called once per tick from the tick-end site beside `validateTickOutput` with `runtime` already in scope, and both rings are read by `incidentBundle`'s `events` and `census` sections plus `__DEBUG.getIncidentRecorderStats()`. Owned on `SimulationRuntime` rather than at module scope, per the load-bearing decision, so a second playthrough cannot inherit the first one's events. Non-vacuous by `src/engine/__tests__/incidentRecorder.test.ts` (wrap behaviour asserted past `INCIDENT_EVENT_RING_SIZE`, oldest-first order across the wrap, and a throwing census that increments `misses`, leaves the tick untouched, and still records the *next* tick — the last clause falsifies the guard rather than confirming it) and by `incidentBundle.test.ts`'s census/recorder assertion.",
    },
  },
  {
    id: 'trace-ring-to-incident-bundle',
    producerSystem: DIAGNOSTICS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'Traces are the causal trail — the one record that answers *why* rather than *what* — so a player who armed recording before the trouble can hand that trail over.',
    mechanism: {
      kind: 'function',
      symbols: ['getTraces', 'isTracingEnabled', 'enableTracing', 'disableTracing'],
      module: 'src/engine/traceBuffer.ts',
    },
    writeSites: ['src/engine/traceBuffer.ts'],
    readSites: [
      'src/engine/incidentBundle.ts',
      'src/components/Game/hooks/useIncidentCapture.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. `enableTracing` had no production caller — the ring was armed only from the DEV bridge and the CLI — so on the deployed build the causal trail could never be turned on at all. The Settings → Trouble toggle is that caller, and `incidentBundle.traces` is the reader. The buffer itself is untouched (358 importers) and stays off by default: `emitTrace` evicts with `shift()` plus a full renumber, which a saturated tick pays per evicted entry, so the toggle names its cost rather than hiding it. Both arms are pinned in `incidentBundle.test.ts`, each setting the module-scope flag itself rather than inheriting a sibling file's — the armed arm emits and asserts a non-empty ring (confirming the arm perturbed something), the disarmed arm asserts the section is the sentence *recording was off* and carries no `entries` key, because an empty array would read as *nothing happened*.",
    },
  },
  {
    id: 'active-ui-state-to-incident-bundle',
    producerSystem: DIAGNOSTICS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'What the player had open when the world looked wrong is half the question; the bundle carries the same record the debug bridge serves, so the two can never disagree.',
    mechanism: {
      kind: 'function',
      // The record crosses the boundary as a value, not as a call: `GameView`
      // composes it and the consumers receive it typed. `IncidentUIState` is the
      // symbol that actually appears on the reading side — declaring only the
      // composer's own name would name a symbol no consumer contains, which is
      // how a row passes review and fails the mechanical check.
      symbols: ['getDebugActiveUIState', 'getDebugOpenModals', 'IncidentUIState', 'getActiveUIState'],
      module: 'src/components/Game/GameView.tsx',
    },
    writeSites: ['src/components/Game/GameView.tsx'],
    readSites: [
      'src/engine/incidentBundle.ts',
      'src/components/Game/hooks/useIncidentCapture.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. The composer already sat outside the `import.meta.env.DEV` guard — only its bridge *registration* is dev-gated — so the production capture path passes the very same callback the bridge registers, rather than a second composer that would drift. `incidentBundle`'s `ui` section stores it and `focus` reads its three selection ids to choose the neighbourhood to dump. Non-vacuous by `incidentBundle.test.ts`: the focus arm asserts the selected actor's neighbours resolve through `getAllEdgesForNode`, and a separate arm asserts a selection id that resolves to no node is marked `missing: true` rather than dropped — a row silently omitted is the failure this section exists to make visible.",
    },
  },
  {
    id: 'encounter-timeline-to-incident-bundle',
    producerSystem: ENCOUNTERS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'The mortals the player watches are the ones they will ask about, so each one arrives with the tail of what actually happened to them.',
    mechanism: {
      kind: 'function',
      symbols: ['getTimeline', 'getTrackedAgentIds'],
      module: 'src/engine/encounterTimeline.ts',
    },
    writeSites: [
      'src/engine/encounterTimeline.ts',
      'src/engine/encounter.ts',
      'src/engine/orchestrator.ts',
    ],
    readSites: [
      'src/engine/incidentBundle.ts',
      'src/components/Game/debug/EncounterCacheView.tsx',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. The timeline accumulates in production with no DEV gate at all (`encounter.ts`, `orchestrator.ts`, `phaseAgentDecision.ts`) and its only reader was the DEV-only `EncounterCacheView`. `incidentBundle`'s `focus` section is the production reader, taking the last `INCIDENT_TIMELINE_TAIL` entries for the selection and for every followed mortal, plus `getTrackedAgentIds()` so a reader can see who else has history to ask for. The formatter/trigger split this subsystem already used is preserved — the bundle takes the raw events, not the TSV.",
    },
  },
  {
    id: 'incident-bundle-to-download',
    producerSystem: DIAGNOSTICS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'The point of the whole chain: one button on the deployed build turns everything above into a file small enough to attach to a message.',
    mechanism: {
      kind: 'function',
      symbols: ['buildIncidentBundle', 'serializeIncidentBundle', 'downloadTextFile', 'incidentBundleFilename'],
      module: 'src/engine/incidentBundle.ts',
    },
    writeSites: [
      'src/engine/incidentBundle.ts',
      'src/components/shared/downloadTextFile.ts',
    ],
    readSites: [
      'src/components/Game/hooks/useIncidentCapture.ts',
      'src/components/Game/SettingsPanel.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "THR-1134. `useIncidentCapture` builds, serializes, downloads and toasts; `SettingsPanel`'s Trouble section is the control, wired through `GameViewTopBar`, and `__DEBUG.buildIncidentBundle()` calls the same assembler so the dev proof and the production path cannot diverge. The serializer is the load-bearing half: `JSON.stringify(state)` does not throw, it returns plausible JSON with the graph as `{\"nodes\":{},…}` and every state `Map` as `{}`, so the bundle is assembled by hand from public getters and the manifest self-check compares collections walked against collections rewritten, tagging `serialization.incomplete` rather than shipping silent. Non-vacuous by `incidentBundle.test.ts`, whose round-trip arm asserts *both* sides against the same live objects — that naive stringify really does lose the `visibilityMap` and the graph, and that the bundle really does carry them — so it fails against the trap rather than against a fixture that never had it. `downloadTextFile` also replaced the two duplicated inline Blob copies in `EncounterCacheView`.",
    },
  },

  // ── Personality & Emergent Traits → outbound (THR-786 first slice) ─────────
  // Audit-on-touch: this subsystem was ⚪ UNAUDITED until THR-786 unified the six
  // trait-predicate read sites. These two rows cover the predicate boundary only.
  // Minting began with THR-790 (`location-traits-shift-encounter-pool`, below);
  // decay and display rows for the remaining waves stay unwritten (THR-791).
  {
    id: 'location-traits-shift-encounter-pool',
    producerSystem: TRAITS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A place earns a trait from what the world already measures about it — long prosperity, long unrest, lingering magic, the dead — and the encounters that gather there follow the trait, so a marked town tells different stories from an unmarked one without anyone authoring the town.',
    ulTerms: ['Location Trait', 'Trait', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: [
        // Write side — the minting phase and the readout it shares with the CLI.
        'phaseLocationTraits',
        'describeLocationTraits',
        // Read side — the pool term `scoreAndSelect` adds, and the table it reads.
        'computeLocationTraitBonus',
        'LOCATION_TRAIT_ENCOUNTER_BONUS',
      ],
      module: 'src/engine/phaseLocationTraits.ts',
    },
    writeSites: ['src/engine/phaseLocationTraits.ts'],
    readSites: [
      'src/engine/encounterScoring.ts',
      'src/engine/locationTraitBonus.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
      'scripts/location-trait-census.ts',
    ],
    // THR-790, traits wave 2 slice 1 — the first producer of location traits from the
    // world's own state. Before it, every `trait.condition.location.*` edge was planted
    // by an encounter aftermath (THR-1143's six), so the parent plan's kill criterion —
    // *does the pool at a marked place differ from the pool at an unmarked one?* — had
    // nothing to measure. This row is that criterion's contract: the phase writes the
    // edge, `scoreAndSelect` reads it as one additive term keyed trait × content tag,
    // and `npm run census:location-traits` measures the shift per seed.
    //
    // THR-1528 extends it with a fifth rule, *Blood-soaked*, whose input is not a scalar
    // but the battle records at the place (`battles-leave-a-record-on-the-ground`), and
    // a fifth pool row (#combat / #loss / #fear / #iron).
    //
    // The load-bearing clause is that the four new traits ride the *existing* prefix,
    // subcategory and effect tables, so the three THR-1143 readers (movement tax, step
    // modifier, target gating) and the location page read them with no new code — the
    // producer is new, the substrate is not. Hysteresis is the settlement-promotion
    // phase's; a minted edge has no term and is released by the phase, never by
    // `decayConditions`.
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        "THR-790. Unit (src/engine/__tests__/phaseLocationTraits.test.ts, 15 arms): each rule mints after LOCATION_TRAIT_SUSTAIN_TICKS at or above enter and not one tick sooner; releases below release and holds inside the dead band; the mid-band holds the counter and a dip below release resets it; Haunted needs the dead and supersedes Veil-thin with a `superseded` record; a 0-1 prosperity reads Destitute; a missing definition is counted and held, never thrown; touchWorld bumps on a mint only; a Place is never minted on. Pool term (src/engine/__tests__/locationTraitBonus.test.ts): scoreAndSelect's finalScore at a Welcoming town rises by exactly computeLocationTraitBonus for a #gold template and by 0 for an off-row template; every table key is a seated content tag and every row names a tag the shipped corpus carries. Carve (src/engine/__tests__/contentQuery-bearerKind.test.ts): the frozen pre-fix predicate returned all ten location ids to an untagged condition_template query (the arm), the resolver now returns none, classes:['location'] returns exactly them, and no shipped condition recipe resolves a location id. Census: npm run census:location-traits on seeds 42/99 x 150 ticks — verdicts recorded on Docs/status/2026-09-22-thr-790.md.",
    },
  },
  {
    // THR-1528 — the substrate `#blood-soaked` waited for. Before it a battle
    // overwrote a settlement's prosperity and subtype and minted no record; a field
    // battle wrote nothing to its ground at all. Now `resolveBattle` writes one
    // `battle_fought` Event per battle (after the aftermath, before the battle node's
    // removal) with an `occurred_at` edge to the outer-tier Location and a
    // `lastBattleTick` stamp; the fifth location-trait rule reads the records in a
    // window (never `deathCount`) and the place MEMORY tells the latest one. Slice 2
    // (THR-1574) adds `fight_fought` through the same readers in its own row,
    // `fights-leave-a-record-on-the-ground`.
    id: 'battles-leave-a-record-on-the-ground',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: TRAITS,
    intent:
      'A battle leaves its history on the ground it was fought over, so the place can say where the war was fought: the word Blood-soaked for ten days, and the battle itself in the place\'s memory for good.',
    ulTerms: ['Location Trait', 'Trait'],
    mechanism: {
      kind: 'function',
      symbols: [
        // Write side — the record writer resolveBattle calls.
        'recordBattleFought',
        // Read side — the rule's input, the place memory's lookup, and the readout.
        'readBloodshed',
        'latestBloodshedRecord',
        'describeBattleRecords',
      ],
      module: 'src/engine/battleRecord.ts',
    },
    writeSites: ['src/engine/battleRecord.ts', 'src/engine/battleResolution.ts'],
    readSites: [
      'src/engine/phaseLocationTraits.ts',
      'src/engine/detailPageResolvers.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-26',
      evidence:
        "THR-1528. Unit (src/engine/__tests__/battleRecord.test.ts, 14 arms, driven through the real resolveBattle): each of the four resolutions writes one battle_fought record at its ground with lastBattleTick stamped and the participated_in outcome from the resolution table (mutual destruction: lost on both sides, no victor in the summary); a field battle on a Place is remembered at the outer-tier Location; a siege records at its town even when its node sits elsewhere; a commander removed by the aftermath gets no edge, one kept as deceased does; no place -> record without occurred_at, traced no_place; a failed write is traced and never throws into resolveBattle; a resolved battle mints Blood-soaked on the next traits pass; a sieged town's MEMORY carries the siege inside the window and the ordinary line outside it. The falsifier (phaseLocationTraits.test.ts): twenty deaths and no record never mint it and write no counter. Live: seed 42 medium CLI to tick 182 wrote 13 battle records across 4 places and held Blood-soaked on 3 of them.",
    },
  },
  {
    // THR-1574 — slice 2 of the blood-soaked ground. A fight with at least one
    // exchange writes one `fight_fought` Event where it was fought (the fighter's
    // outer-tier Location; for a lair fight, the lair) with `participated_in` from both
    // sides and a `lastFightTick` stamp. The writer is the FIRST branch in
    // `FIGHT_END_BRANCHES`, so the record exists even when a later branch throws.
    // It reuses slice 1's readers: `readBloodshed` weights a fight at
    // BLOOD_SOAKED_FIGHT_WEIGHT (three fights soak the ground), the place memory tells
    // the latest record, and the debug readout lists it.
    id: 'fights-leave-a-record-on-the-ground',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      'A fight where blows were actually exchanged leaves its history on the ground it was fought on, so a lair where the beast is fought again and again reads Blood-soaked, and a mortal who fled at the sight of the beast leaves no mark.',
    ulTerms: ['Location Trait', 'Trait'],
    mechanism: {
      kind: 'function',
      symbols: [
        // Write side — the dispatcher branch and the writer it calls.
        'fightRecordBranch',
        'recordFightFought',
        // Read side — slice 1's readers, which weight and tell a `fight_fought` record.
        'readBloodshed',
        'latestBloodshedRecord',
        'describeBattleRecords',
      ],
      module: 'src/engine/fights/fightRecord.ts',
    },
    writeSites: ['src/engine/fights/fightRecord.ts', 'src/engine/fights/fightOutcome.ts'],
    readSites: [
      'src/engine/phaseLocationTraits.ts',
      'src/engine/battleRecord.ts',
      'src/engine/detailPageResolvers.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-27',
      evidence:
        "THR-1574. Unit (src/engine/fights/__tests__/fightRecord.test.ts, 15 arms, driven through the real onFightEnded with the shipped branches): the branch is first in FIGHT_END_BRANCHES; a fight with an exchange writes one fight_fought record at the outer-tier Location (a fighter in a Place is remembered at its lair) with lastFightTick stamped and participated_in from fighter and opponent; a duel writes one record, not two; no_opponent, opponent_gone and a zero-clash rout write none (traced no_exchanges), while a rout after a real clash does; a failed write is caught and traced and the later branches still run; three records inside the window reach BLOOD_SOAKED_ENTER and one does not. Live: seed 42 medium CLI, three spawn fights at Ardenmor Keep (t7, t14, t17) read bloodshed 1.02 and minted Blood-soaked at t17; one fight read 0.34 and minted nothing.",
    },
  },
  {
    id: 'reputation-with-unified-read',
    producerSystem: FACTIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Reputation means one thing wherever the game asks it — the social score between a and b — so a standing earned in a town, a guild or a friendship reads in one vocabulary and moves the same things.',
    ulTerms: ['Reputation'],
    mechanism: {
      kind: 'function',
      symbols: ['getReputationWith', 'applyReputationWithDelta', 'meetsReputationWithRequirement', 'reputationLeverageTerm', 'getNotableStandings'],
      module: 'src/engine/reputation.ts',
    },
    writeSites: [
      'src/engine/reputation.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/phaseReputationDecay.ts',
    ],
    readSites: [
      'src/engine/targetActions.ts',
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/socialLeverage.ts',
      // THR-1580: the reputation walk scales Shadow distortion and Heart resistance by how much each agent holds.
      'src/engine/reputationWalk.ts',
      // THR-1580: power renown's tier (Noted / Renowned / Legendary) reads the share.
      'src/engine/phaseReputationTraits.ts',
      // THR-1580: army gates (faction Gold, commander Iron, size bands) and the campaign mirror read the share.
      'src/engine/armySpawning.ts',
      'src/engine/notableAgendas.ts',
      // THR-1580: the stranger-curiosity Eye gate in the social bond modifier reads the share.
      'src/engine/socialEncounterGeneration.ts',
      // THR-1580: the ring-founding Shadow recruit preference reads the share.
      'src/engine/strategicGraphOps.ts',
      // THR-1580: the mentor / apprentice tier gates and the Surpassing comparison read the share.
      'src/engine/mentorshipUndertaking.ts',
      'src/engine/mentorshipOutcomes.ts',
      // THR-1211: the `past_crime` secret branch, which used to read a
      // `relates_to.properties.reputation` that nothing writes.
      'src/engine/secretGeneration.ts',
      'src/engine/views/subjects/placeRows.ts',
      'src/engine/views/subjects/personRows.ts',
      // THR-2111: the faction page's "Reputations they hold" reads the membership leg
      // (`member_of.reputation`, banded by `getReputationWord`). It used to read a
      // `faction.properties.reputations` that nothing writes.
      'src/engine/detailPageResolvers.ts',
    ],
    verifiedLive: {
      date: '2026-08-23',
      evidence:
        "THR-1206, director ruling. Six mechanisms wore the word `reputation` and disagreed; a seventh (`trait.condition.location.standing_welcome`) did reputation's job under a bespoke noun the director vetoed on player surfaces. This is a READ unification plus one new store, deliberately NOT a store migration (strangler ruling in the plan): `getReputationWith` dispatches membership (`member_of.reputation`) → edge (`reputation_with`) → bond (`relates_to.trust`, remapped [-1,1]→[0,1]) → default, and every leg's band word comes from the single `getReputationWord` vocabulary, which is what makes the stores one concept on every surface. The new `reputation_with` edge family (actor → actor|location, required `score`+`lastChangedTick`) fills the two pairs no store covered: agent↔location, and agent↔faction WITHOUT membership — `applyFactionReputationGain` no-ops with `not_a_member`, so a non-member could never earn standing with a community at all. Sparse by construction: minted on first write, decayed toward neutral in phase 6.6 and DELETED once inside `REPUTATION_WITH_PRUNE_EPSILON`, so the sweep is O(edges that exist) and there is no N×M scan. Every consumer ships in the same change, so this is not a write nobody reads (the THR-1154 flaw): the `requiredReputationWith` eligibility gate at both filter sites, the signed opening-leverage term in `computeInitialLeverage` (signed, unlike its bonus-only siblings — standing that has soured is as real as standing earned), and two profile surfaces. Non-vacuous by `src/engine/__tests__/reputation.test.ts` (22 tests: all four dispatch legs in BOTH polarities, priority order between legs, directionality, the cap/clamp/mint/sublocation-resolve write behaviour, decay from both sides, and the prune) — falsified 2-of-22 red with the sublocation resolve reverted — plus `src/components/Game/__tests__/reputationSurfaces.test.tsx` (8 render assertions on the real components, falsified 2-of-8 red with the FactionSheet banding reverted). The first migrated content is the Grateful Kin gratitude beat, whose three bands replaced `apply_condition → standing_welcome` with `reputation_with` deltas and whose four chips now state 'reputation with {target}' — pinned by the corpus and veil suites, which were red on the old noun until updated.",
    },
  },
  {
    id: 'trait-predicate-resolution',
    producerSystem: TRAITS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A trait gate anywhere in the engine means the same thing: the world reacts to who someone is, by the same rules whichever system is asking.',
    ulTerms: ['Trait'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveTraitPredicate', 'collectBearerTraitRefs', 'bearerMatchesPredicate'],
      module: 'src/engine/traitRefIndex.ts',
    },
    writeSites: ['src/engine/traits.ts', 'src/engine/traitRefIndex.ts'],
    readSites: [
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/effects/effectPredicates.ts',
      'src/engine/graphConditions.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/spellActivation.ts',
    ],
    verifiedLive: {
      date: '2026-07-26',
      evidence:
        'THR-786. All six pre-existing trait vocabularies now route through `collectBearerTraitRefs` + `bearerMatchesPredicate`: encounter filter pipeline (`requiredTraits`/`blockedByTraits`), effect-predicate context builder (`has_trait:`/`lacks_trait:` sugar), graphConditions (`agent_has_trait`/`agent_lacks_trait`), ambition snapshot eligibility (`buildAmbitionAgentSnapshot`), spell prerequisites (`checkPrerequisites`), and item-granted keys. Non-vacuous by the unchanged-behavior contract suite `src/engine/__tests__/contracts/traitPredicate.contract.test.ts`, which pins each site\'s pre-migration vocabulary (31 PRESERVED assertions, all green pre- and post-migration) and separately asserts the 4 deliberate widenings + 2 dead-read repairs, each of which was verified failing before the migration. Reach note (THR-811, 2026-07-27): the encounter read site resolved its template via `getAnyEncounterById`, so `requiredTraits`/`blockedByTraits` were unreadable on 43 of the 213 cache-registrable template ids — the predicate was shared but the encounter site could not see the authoring on that id set. It now resolves via getUnifiedTemplateById; no production encounter template declares either field yet, so this widened reach rather than changing any current verdict. Seventh consumer added (THR-802, 2026-07-27): `src/engine/kpi/branchingDistance.ts` was a production reader the THR-786 migration could not see — both its `requiredTraits` reads sat inside the THR-489 red typecheck baseline as `Property \'requiredTraits\' does not exist`, so the grep for typed readers missed them and it kept comparing `e.target` to `req.traitId`. It now routes through the shared pair like every other site. Diagnostic-only (the `kpi:branching-audit` CLI path, never the tick loop), so this changes what the readout reports rather than any gate outcome; covered by `src/engine/kpi/__tests__/branchingDistanceTraitGate.thr802.test.ts`, falsified 5-of-6-red against the pre-fix build.',
    },
  },
  {
    id: 'artifact-traits-on-the-edge',
    producerSystem: ATTACHMENTS,
    consumerSystem: TRAITS,
    intent:
      'A thing can be Storied or Cursed the way a mortal can be wounded, and every reader — the trait gate, the sheet, the debug readout — sees the same edge.',
    ulTerms: ['Trait', 'Attachment'],
    mechanism: {
      kind: 'function',
      symbols: ['assignArtifactTrait', 'recordArtifactEncounterPresence', 'readArtifactTraits', 'describeArtifactTraits'],
      module: 'src/engine/artifactTraits.ts',
    },
    writeSites: [
      'src/engine/strategicGraphOps.ts',
      'src/engine/graphOpExecutor.ts',
      'src/engine/returnEngine.ts',
      'src/engine/encounter.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    readSites: [
      'src/engine/views/subjects/itemRows.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1521 (traits wave 2, slice 3). `has_trait.sourceNodeType` gained `artifact` / `artifact_legendary`; `artifactTraits.ts` is the ONE writer and carries the holdings carve-out (a holding face is type-legal and refused — the schema is per node type, so the refusal cannot live in the row). Producers: `mintMasterwork` stamps `trait.artifact.storied` at level 1; `curse_artifact` writes `trait.artifact.cursed` beside THR-661\'s `properties.cursed` flag (untyped, read by nobody) and `nullify_artifact` removes it; the monster return\'s `cursed: true` op gets the same edge at its one apply site; both encounter-growth roads (`encounter.ts`, `unifiedActionResolution.ts`) call `recordArtifactEncounterPresence`, which lifts Storied a level every `ARTIFACT_STORIED_ENCOUNTERS_PER_LEVEL` encounters to `maxLevel`. Consumers: `resolveTraitPredicate` with the artifact as bearer (by tag `#cursed`, by id, by name — the pre-fix arm proves the flag alone satisfied none), `ArtifactSheet`\'s Traits chips (words, never a numeral), `__DEBUG.getArtifactTraits`, CLI `traits`. The `condition_template` carve excludes `trait.artifact.*` unless the query names `classes: [\'artifact\']`, with a pre-fix arm proving the raw carve does index them. Non-vacuous by `src/engine/__tests__/artifactTraits.test.ts` (schema, carve-out, cursed-before/after, mint, climb, cap, carve, seating, traces) and `ArtifactSheet.test.tsx` (Law 56 chip anchored to the edge, Law 13 words, Law 4 absence, holding face never shows one, tag chips through the shared vocabulary).',
    },
  },
  {
    id: 'trait-ref-authoring-vocabulary',
    producerSystem: TRAITS,
    consumerSystem: AMBITIONS,
    intent:
      'An authored trait hook names a trait the world can actually mint, so a gate the content promises is a gate the player can meet.',
    ulTerms: ['Trait'],
    mechanism: {
      kind: 'function',
      symbols: ['validateTraitRefs', 'buildTraitRefIndex', 'resolveTraitRefs'],
      module: 'src/engine/traitRefValidation.ts',
    },
    writeSites: [
      'src/data/ambition-templates.ts',
      'src/data/choice-set-catalog.ts',
      'src/data/artifact-templates.ts',
      'src/data/reward-attachment-catalog.ts',
    ],
    readSites: ['src/engine/traitRefValidation.ts', 'src/debug-bridge.ts'],
    // LEAKED, and measured rather than assumed: `validateTraitRefs()` reports 62 dead
    // gates against the 64 shipped trait definitions (43 ambition boosting/blocking/
    // required, 15 ambition graphConditions, 4 `has_trait:` choice-set predicates),
    // plus 21 phantom grant keys. Authored refs are bare snake_case (`master_smith`,
    // `pacifist`); definitions use `trait.<category>.<kebab>` ids, Title Case names and
    // `#tag` tags — the two vocabularies have never intersected. THR-786 built the
    // detector; reconciling the content is its own pass.
    badgeOverride: {
      badge: 'LEAKED',
      reason:
        'Detector shipped and measured (THR-786): 62 of the authored trait refs resolve to no trait definition, so those gates can never pass. Reconciling the authoring vocabulary against the minted definitions is content work outside the predicate floor.',
      deferralTicket: 'THR-800',
    },
    deferralTicket: 'THR-800',
  },

  // ── Attachments → outbound ────────────────────────────────────────────────
  {
    id: 'attachment-effects-shape-resolution',
    producerSystem: ATTACHMENTS,
    consumerSystem: ENCOUNTERS,
    intent: 'Items shape action resolution rolls — a blade makes its bearer likelier to succeed.',
    ulTerms: ['Attachment', 'Test Shaper'],
    mechanism: { kind: 'node-prop', symbols: ['collectAttachmentEffects', 'collectTestShapers'] },
    writeSites: ['src/engine/effectResolver.ts', 'src/engine/effects/**'],
    readSites: ['src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence: `effects[] → effectWalker → collectTestShapers is the live mechanical path (2026-03-31 generic effect system). ${AUDIT_EVIDENCE}`,
    },
  },
  {
    id: 'attachment-grants-trait-while-held',
    producerSystem: ATTACHMENTS,
    consumerSystem: ENCOUNTERS,
    intent: 'Items grant traits while held, gating encounter eligibility (treasure-map, ruin_seeker).',
    ulTerms: ['Attachment', 'Trait'],
    mechanism: { kind: 'node-prop', symbols: ['grantsTraitWhileHeld'] },
    writeSites: ['src/data/reward-attachment-catalog.ts', 'src/types/attachments.ts'],
    readSites: ['src/engine/encounterScoring.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence: `3 production files reference grantsTraitWhileHeld incl. the encounterScoring gate. ${AUDIT_EVIDENCE}`,
    },
  },
  {
    id: 'attachment-effects-tick',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Effects & Conditions',
    intent: 'Effects tick, decay, stack and expire on their host agent.',
    mechanism: { kind: 'function', symbols: ['effectTick', 'effectShellRuntime'] },
    writeSites: ['src/engine/effects/**', 'src/engine/effectShellRuntime.ts'],
    readSites: ['src/engine/unifiedActionResolution.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `Orchestrator phase 2a.4 runs effectTick. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'attachment-effect-event-raises',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Effects & Conditions',
    intent: 'Game events reach event-triggered effect primitives (reactive, until_event, stacking, transform, one-shot resource_manipulate) on the agents they happen to.',
    mechanism: { kind: 'function', symbols: ['raiseEffectEvent', 'processEffectEvent'] },
    writeSites: [
      'src/engine/phaseMovement.ts',
      'src/engine/battleResolution.ts',
      'src/engine/orchestrator.ts',
      'src/engine/phaseDoom.ts',
      'src/engine/effects/conditionProxyEvents.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/effects/actionTriggerPayloads.ts',
      'src/data/undertaking-objects.ts',
      'src/engine/spellCasting.ts',
    ],
    readSites: ['src/engine/effects/effectEventDispatch.ts', 'src/engine/effects/effectEvents.ts'],
    verifiedLive: {
      date: '2026-08-26',
      evidence: 'THR-1571 (2026-09-29) gave the spell_cast trigger moment its producer: resolveCast raises it on the caster after every cast, landed or fizzled, through checkAndFireActionTriggers (the action-trigger half of this contract, mirroring the movement_complete site). It had been declared in ActionTriggerEvent since THR-719 and raised by nothing, so ITEM_HONEST_TRIGGER_EVENTS refused it; it is now listed live. Read-back: spellCasting.test.ts › "success: the caster moves…raises spell_cast" carries an on:spell_cast resource_delta trigger on the caster and asserts the essence moved. THR-1624 (2026-09-26) gave the blessed/cursed reactive triggers a producer: every condition-landing site now calls raiseConditionLanded, which raises damaged for #negative (unchanged) and blessed for #blessing / cursed for #curse, persons only, landing only. The bless/curse undertaking verb (undertaking-objects.ts inflictCondition) joined the landing sites — before it raised nothing, not even damaged for a curse. Non-vacuous by reactiveWindow.test.ts: the census has no skip branch left, and two fixture-world arms land a real #blessing / #curse catalog condition through applyConditionToActor and read the Ember Sigil / Whispering Eye burst off the resolver as a control-world delta. THR-1244 (stage 6) added the condition producer, closing the last three trigger families that had no source event: the damaged/healed reactive triggers, the on_damaged/on_heal stack triggers, and the take_damage expiry event. They were unreachable BY CONSTRUCTION rather than by omission — the game has no per-agent damage model, so there was no hit-point subtraction to raise from, and the branch sat inert behind an absent number. The proxy reads the shape the game does have: a wound IS a condition with a countdown, so inflicting a harmful condition raises damaged and lifting one EARLY raises healed, from all three aftermath condition writers (apply_condition, condition_attachment, remove_condition) through conditionProxyEvents. condition_attachment is included deliberately and is not redundant: every shipped trait.condition.wounded in the tavern package authors that kind, so wiring only apply_condition would have left the busiest infliction path silent while the stage read as done. Natural expiry raises NOTHING, enforced by where the raise lives rather than by a check — conditionDecay.ts is the one tick-driven expiry path (THR-761) and does not call the module — because a proxy keyed on "a condition went away" would fire every ward in the world on every decay sweep. Harm is the #negative tag, so polarity gates both directions (gaining blessed is not damage, losing it is not a heal); carriers are persons only, since a place under a plague scare and an army carrying a headcount have no body to hurt. Non-vacuous by falsification: each of the four guards was individually disabled and each failed exactly its own test and no others — harm gate 2 failed, person gate 1, the condition_attachment raise 1, the removedCount gate 1 — and adding a raise INTO conditionDecay fails exactly the natural-expiry silence test, which is the assertion the "early" half rests on. Unit coverage: src/engine/effects/__tests__/conditionProxyEvents.test.ts (16 tests, asserting the downstream trigger actually moved — a stack incremented, an attachment destroyed — rather than only that a trace appeared). THR-1257 closed the known gap: actionTriggerPayloads.ts condition_grant/condition_remove was a fourth live writer of the same has_trait edge that raised nothing, and its conditions lived in catalogs tagged topically (#cursed, #curse, #wound, #blessing) with no polarity, so wiring the site alone would have made the raise live and silently misclassifying. Both shipped together: applyActionTriggerPayloads now takes GameState rather than WorldGraph and raises through the same proxy, and 47 conditions across anomaly-reward-catalog.ts, starter-attachments.ts, reward-attachment-catalog.ts and economic-trait-content.ts were normalised onto #negative/#positive, so ONE predicate now classifies every catalog. The reachable set is wider than the grants suggest — condition_remove matches on TAGS, so the single authored tags:[#wound] removal reaches every #wound condition in the repo, reward-attachment-catalog.ts included; normalising only the catalogs the grants name would have left the healing half blind. The orchestrator call site threads its runningEffectStates map and reads the merged map back, because it sits inside the loop whose end-of-tick assignment would otherwise discard the raise: falsified by reverting that call site to the pre-THR-1257 shape, which leaves the damaged trace firing while the downstream stacking write reads 0 instead of 1 — i.e. a raise that looks healthy from the trace stream and has lost its effect. Re-entrancy was checked and is not a risk: checkAndFireActionTriggers has exactly three phase-level callers and neither effectExecutors nor effectEvents calls it, so a raise cannot re-enter the trigger path and no depth guard exists. Coverage: conditionProxyActionTrigger.test.ts (14 tests incl. a control arm for the caller shape and both absences — a boon raises nothing, an army raises nothing) and conditionProxyOrchestrator.test.ts (drives real runTick). The polarity closure is enforced, not remembered: conditionProxyEvents.test.ts pins all 60 condition nodes across all five catalogs and fails on any that ships without a polarity tag. Prior evidence — THR-1239. The consumer half was always live and the producer half was almost entirely missing: outside the single encounter_outcome raise in the orchestrator, no site in the engine ever constructed an EffectEvent, so the whole executor family (teleport, spawn, compel, cascade, ...) was unreachable in normal play while looking wired. Movement arrival now raises entered_hex and battle create/resolve raise combat_started/combat_ended, all four sites through the shared raiseEffectEvent; the orchestrator site was migrated onto it rather than kept as a second copy. Every raise emits effect.event_raised carrying its site and reactive count, so a live-but-unheard producer is distinguishable from an unwired one. Live evidence: seeded medium CLI run, `printf "tick 30\ntraces 5000\nexit\n" | npm run cli -- --seed 42 --map medium` yields 10 entered_hex raises at movement_arrival. Unit coverage: src/engine/effects/__tests__/effectEventDispatch.test.ts (12 tests, asserting the executor trace rather than the return count, so a dispatcher that never reached executeEffect would fail).',
    },
  },
  {
    id: 'effect-executor-overlay-persistence',
    producerSystem: 'Effects & Conditions',
    consumerSystem: 'Effects & Conditions',
    intent: 'Terrain overlays and rule overrides an executor produces are persisted on GameState, expire on schedule, and are readable by the systems they govern.',
    mechanism: { kind: 'function', symbols: ['applyExecutionOverlays', 'expireOverlays', 'getPersistedRuleOverride'] },
    writeSites: [
      'src/engine/effects/effectEventDispatch.ts',
      'src/engine/phaseDoom.ts',
    ],
    readSites: [
      'src/engine/effects/effectOverlayStore.ts',
      'src/engine/effects/effectQueries.ts',
      'src/engine/orchestrator.ts',
    ],
    verifiedLive: {
      date: '2026-08-25',
      evidence: 'THR-1240. Both halves of this contract existed and were never joined: executeAlterTerrain and executeModifyRules have always returned populated terrainOverlays/ruleOverrides on ExecutionResult, and every consumer looped result.mutations — which both executors leave EMPTY — applied nothing, and dropped the other two fields. The primitives therefore returned success: true and changed nothing, which is the value-level deadness this registry exists to catch: symbol-matching greps both sides green. GameState.activeTerrainOverlays (hex-keyed) and activeRuleOverrides (agent-keyed) are the destination; the drain moved into applyExecutionResult so there is ONE apply path (phaseDoom\'s duplicated inline mutation loop was migrated onto it rather than left as a second copy that could keep dropping fields). Expiry runs world-level once per tick in the orchestrator effect-tick phase, since an overlay outlives the agent that cast it. Non-vacuous by falsification: disabling the single drain line fails exactly the two end-to-end tests and no others (2 failed / 19 passed), so the tests assert the wiring rather than the store. Unit coverage: src/engine/effects/__tests__/effectOverlayStore.test.ts (21 tests), driving the REAL executors rather than hand-built overlay literals — a fixture that builds its own ActiveTerrainOverlay would pass identically against the broken build, because the break was never in the store. Reach note: the catalog\'s own alter_terrain uses (artifact-templates.ts) sit behind artifact activation, which is still dormant; the live producer today is a reactive nested effect, which THR-1239 made reachable. Stage 4 migrates create_barrier onto alter_terrain and is what puts catalog content on this path.',
    },
  },
  {
    id: 'rule-overrides-reach-owning-sites',
    producerSystem: 'Effects & Conditions',
    consumerSystem: 'Effects & Conditions',
    intent: 'Every RuleOverrideKey is read by the one system that owns the rule it bends, through a single shared reader.',
    mechanism: {
      kind: 'function',
      symbols: ['readMultiplierOverride', 'readBonusOverride', 'readFlagOverride', 'readReachOverride'],
      module: 'src/engine/effects/ruleOverrideConsumers.ts',
    },
    writeSites: ['src/engine/effects/ruleOverrideConsumers.ts'],
    readSites: [
      'src/engine/movementCost.ts',
      'src/engine/encounterAwareness.ts',
      'src/engine/agentLifecycle.ts',
      'src/engine/conditionDecay.ts',
      'src/engine/capabilityGrowth.ts',
      'src/engine/factionReputation.ts',
      'src/engine/effectTick.ts',
      'src/engine/spellActivation.ts',
      'src/engine/rewardPool.ts',
      'src/engine/resolutionModifiers.ts',
      'src/engine/phaseDoom.ts',
    ],
    verifiedLive: {
      date: '2026-08-26',
      evidence: 'THR-1241. This is the read half of the contract THR-1240 opened, and the exact deadness class this registry exists to catch: the store kept overrides correctly and eleven of thirteen keys had NO consumer at all, so `getActiveRuleOverride` greps green on both sides while `death_prevented` did nothing. Five keys had shipped content promising a player something that never happened (death_prevented, awareness_range_bonus, healing_multiplier, spawn_rate_multiplier, tier_advancement_cost_multiplier). Each key now has exactly one owning site, listed above; doom_rate_multiplier — the only key that HAD a consumer — was migrated off its hand-rolled inline scan in phaseDoom onto the same reader, because that scan saw only attachment-declared overrides, folded unclamped, and ignored duration/cooldown/suppression. A non-neutral read emits effect.rule_override_consumed carrying its site, so a wired-but-never-triggered key is distinguishable from an unwired one. Unit coverage: src/engine/effects/__tests__/ruleOverrideConsumers.test.ts (19 tests) drives the OWNING SITES, never the reader — asserting readMultiplierOverride returns 0.5 would pass against a build where no site calls it, which is stage 2 wearing the stage 3 name. Each key is asserted in both arms (with override, bare control) against an observable outcome: a traversal cost, a wound countdown, a reputation delta, a tier curve. THR-1571 closed the known partial reach: backlash_severity_multiplier is read at spellActivation.backlash, and activateSpell now has a production caller — resolveCast, reached through use × Power (and the debug lever castSpell) — so the key is live in play wherever a cast resolves; evaluateBacklashForBand carries the same severity shift the legacy evaluateBacklash does. Two derived readings are judgement calls argued at their sites: tier_advancement_cost_multiplier inverts into growth (no priced transaction exists for a tier, so the cost IS the growth owed), and backlash_severity_multiplier shifts an enum one band rather than scaling a number that does not exist.',
    },
  },
  {
    id: 'aura-reaches-resolution-modifiers',
    producerSystem: 'Effects & Conditions',
    consumerSystem: ENCOUNTERS,
    intent: "A nearby agent's aura tilts the step someone else is resolving — the one modifier the acting agent does not carry, named on the panel like every other.",
    mechanism: {
      kind: 'function',
      symbols: ['collectAuraEffectsNear', 'selectAuraEmitters', 'resolveAuraModifiers', 'collectAuraContributions'],
      module: 'src/engine/effectAura.ts',
    },
    writeSites: ['src/engine/effectAura.ts'],
    readSites: [
      'src/engine/resolutionModifiers.ts',
      'src/engine/orchestrator/phaseAscendantHandFilter.ts',
    ],
    verifiedLive: {
      date: '2026-08-25',
      evidence: 'THR-1243. effectAura.ts shipped complete and tested with ZERO production importers — both halves written, never joined, which is the deadness this registry exists to catch (a symbol grep found resolveAuraModifiers only in its own module and its own test). The reason it was never wired is structural: an aura is the only resolution modifier sourced from an agent other than the one being resolved, so there was no per-agent walk to hang it on, and hanging it on the tick loop meant an O(agents²) proximity scan for a number almost nobody reads. It is resolved lazily instead, for one agent, at the moment a step resolves. collectAuraEffectsNear moves the distance test BEFORE the attachment walk, so the expensive half runs only for agents within AURA_MAX_RADIUS. Two bounds do different jobs: AURA_STACKING_CAP (3) bounds how many emitters may speak, EFFECT_MODIFIER_CAP clamps how loud the answer may be — without the first a crowded settlement hex decides a step by attendance. Non-vacuous by falsification: forcing the distance test true fails exactly one test (the out-of-range drop) and removing the `aura` prose pair fails exactly one other (the factor line), 2 failed / 51 passed, so the tests assert the wiring and the naming rather than the aggregator. Content pillar: DERIVED_FACTOR_SENTENCES gained an `aura` pair naming the EMITTING AGENT, not its item — deriveContributionLines silently drops any kind with no authored sentence, so without it the modifier would have moved the roll as an unnamed number, which is the exact failure the factor panel exists to prevent. Reach note: no shipped catalog entry authors an `aura` effect yet, so the live producer today is content this unlocks rather than content already waiting; the mechanism is proven end-to-end through computeResolutionModifiers against real graph fixtures (auraModifier, totalModifier, and a named contribution), not through a hand-built AuraEntry literal.',
    },
  },
  {
    id: 'effect-vocabulary-consolidated-spellings',
    producerSystem: 'Effects & Conditions',
    consumerSystem: 'Effects & Conditions',
    intent: 'Every effect capability content can author reaches a live mechanism — duplicate spellings are retired and their content migrated onto the mechanism that already executes.',
    mechanism: {
      kind: 'function',
      symbols: ['applySuppressions', 'getRevealRanges', 'isImmuneToAnyTag', 'normalizeTag'],
      module: 'src/engine/effects/effectSuppression.ts',
    },
    writeSites: [
      'src/engine/effects/effectSuppression.ts',
      'src/engine/orchestrator.ts',
      'src/engine/effectExecutors.ts',
      'src/engine/effects/castRelocation.ts',
    ],
    readSites: [
      'src/engine/phaseMovement.ts',
      'src/engine/encounterAwareness.ts',
      'src/engine/movementCost.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/effects/effectQueries.ts',
    ],
    verifiedLive: {
      date: '2026-08-26',
      evidence: 'THR-1571 (2026-09-29): teleport and forced_move became live mechanisms — both returned mutations: [] before, so a Veilwalk paid its price and went nowhere; they now resolve a place-tier landing (castRelocation.ts) and return the remove_edge + add_edge pair rebindLocatedAt writes, traced as effect.teleported when the graph shows the move. dispel stopped deleting nodes: it pushed remove_node on whatever it matched, which since THR-1395 (one shared condition definition) cured every bearer and deleted the condition itself, and deleted a possessed item outright; it now lifts only the target\'s has_trait bearing and silences a matched possession for DISPEL_ITEM_SUPPRESS_TICKS through a new suppressRequests channel applyExecutionResult writes. And a spell definition node\'s runtime state is keyed by the bearing edge (attachmentStateKey), so applySuppressions silencing one bearer\'s carried spell no longer silences it world-wide. Both arms in spellCasting.test.ts (landing within range vs staying put on a fizzle; the other bearer keeps the condition and the definition survives; a seal on one bearer only); fightEvents.test.ts\'s two dispel reactives were re-pinned from "node gone" to "silenced, kept". THR-1242. Nine spellings retired and their content migrated: graph_mutation/outcome_shift/auto_succeed had zero refs; reroll (3) -> test_shaper, swap_reach (1) -> the encounter_reach_override rule key, haste/slow/freeze_duration (13) -> cooldown/movement/duration multiplier keys, create_barrier (5) -> alter_terrain with the shrouded/warded overlays. Retiring a spelling is NOT the same claim as keeping the capability, so the tests come in two shapes: retirement sweeps run against the REAL catalogs (a fixture would verify fiction, since the claim is about what ships) and match only a `type: \'x\'` position, because a bare substring sweep for "slow" hits an adjective table in archetype-content and would report a false positive forever. Three primitives were wired rather than migrated, and each was a different shape of dead. `suppress` was the inverse of the usual case — a CONSUMER with no producer: EffectRuntimeState.suppressed has been read by effectResolver, effectQueries, consumableCharges and effectEvents since the primitive architecture landed and set by nothing, so four artifacts promised to silence magic and silenced nothing; applySuppressions is now its one writer, run once per tick before the effect tick so an attachment silenced this tick does not also act this tick. `reveal` had 17 content refs and no consumer of any kind; it now floors the awareness horizon (encounters target) and lifts fog on arrival (hexes target). `tag_immunity` had a complete query with ZERO callers AND a namespace mismatch that would have made it read as wired and block nothing — condition trait nodes carry #-prefixed tags while most immunity content wrote them bare, so `fear` would never have matched `#fear`; content is migrated to the # spelling and comparison normalizes both sides. Non-vacuous by falsification: reverting the walker to its private MAX_EFFECTS_PER_NODE=12 fails exactly the three content-guard tests, and removing the self-cancel guard from applySuppressions fails exactly the one that names it (4 failed / 79 passed), so the tests assert the wiring rather than the helpers. The create_barrier migration additionally required giving the stage-2 overlay store its first PRODUCTION reader (movementCost for warded, encounterAwareness for shrouded) — without it the migration would have moved five artifacts from a dead spelling onto a dead mechanism: persisted, traced, and still changing nothing a player could feel.',
    },
  },
  {
    id: 'spell-cast-applies-effects',
    producerSystem: 'Effects & Conditions',
    consumerSystem: 'Effects & Conditions',
    intent: 'A cast resolves through one resolver: the band decides whether its effects land, the landed effects and any backlash reach the graph through the live applier, and its soul price reaches quintessence.',
    ulTerms: ['Spell', 'Strained'],
    mechanism: { kind: 'function', symbols: ['resolveCast', 'activateSpell', 'applyExecutionResult'], module: 'src/engine/spellCasting.ts' },
    writeSites: ['src/engine/spellCasting.ts', 'src/engine/spellActivation.ts', 'src/engine/castChannel.ts', 'src/engine/agentDetection.ts'],
    readSites: [
      'src/data/undertaking-objects.ts',
      'src/engine/effects/effectEventDispatch.ts',
      'src/engine/effectAura.ts',
      'src/engine/phaseQuintessence.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/engine/views/stage/buildStepCastModel.ts',
    ],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1572 extends the result with CastResult.notice: a generated transgression spell places one forbidden_contact mark on its caster on every cast (landed or fizzled), once per caster per spell — the new consumer is state.hiddenMarks (see spell-notice-reveals-through-hidden-marks). Generated spells reach both call sites through resolveSpellTemplate. THR-1683: a landed cast now holds. Before, the modifier-only effects of a spell (aura, conditional, duration, stacking, non-clock resource_manipulate) went to modifierOnlyResult and wrote nothing, so a landed Hollow Crown changed only the odds of one step; and resolveCastTarget ignored targeting.filter, aiming Hollow Crown (enemy) at an ally of the caster. After: splitCastEffects routes MODIFIER_ONLY_EFFECT_TYPES to applyCastChannel (castChannel.ts), which bears the shared condition trait.condition.cast.<spellId> on the caster through applyConditionToActor for the duration ticks or CAST_CHANNEL_DEFAULT_TICKS_BY_TIER; effectAura.ts reads its aura off has_trait with no new reader, and decayConditions ends it. The write is read back off the graph as CastWrite { channel: cast_condition } and traced on spell.cast_resolved. castChannel.test.ts: an enemy one hex away reads -0.08 Gold while the bearing holds and 0 after it expires; a fizzle writes nothing; with the bonded ally and a stranger beside the caster the target is the stranger; with only the ally the step declines no_target. Live-read caveat: a 150-tick seed-42 medium run resolves zero casts (none on main either; primed with Hollow Crown on 104 casters, 68 step decisions all declined: 51 no_fitting_spell, 15 sealed), so no in-play cast has yet exercised the channel. THR-1670 S2 adds the second call site: a step cast. decideStepCast (unifiedActionResolution.ts) records the mortal\'s decision on UnifiedAction.stepCasts; the roll carries it as one named `spell` contribution; executeStepResult then calls resolveCast with the step\'s own band (site: step), and the chips read CastResult.writes back off the record (buildStepCastModel.ts). stepCast.thr1670.test.ts: a success band lands Hollow Crown and writes its price condition; a failure fizzles it and still pays. Live in the browser on the ?spell= review link (pre-card 0.35 → cast → landed → one chip). THR-1571 S1. Before: activateSpell had one live caller (use × Power) that read the outcome and soul price and dropped appliedEffects and backlashEffect, behind a coin seeded mulberry32(tick * 104729 + actorId.length) — so a cast applied nothing, and two casters with same-length ids shared a stream. After: resolveCast is the only path; the band (ctx.outcome, the undertaking checkpoint band) replaces the coin; CAST_LANDED_BANDS applies effects through executeEffect → applyExecutionResult; backlash is read against the band by BACKLASH_ELIGIBLE_BANDS_BY_TRIGGER on its own seeded stream (hash of backlash:seed:siteRef:caster); the reach_drain payment lands condition.strained.<reach> through applyConditionToActor instead of writing the dead singular domainCapability; cooldowns are per caster in GameState.castCooldowns; the soul price is queued as a spell_price quintessence event (FB3). Both arms in spellCasting.test.ts: a success-band Veilwalk moves the caster within range 3, lands Strained Veil and writes no domainCapability; a failure-band one leaves located_at unchanged and still pays. Two casters of one spell hold independent cooldowns. Live-read in play: use × Power is reachable through one ambition profile (ambition-templates.ts); in a 30-tick seed-42 medium run no cast fired, because every seeded caster was dealt the fate-woven fallback (see seeded-spell-holders) — the step cast (THR-1670) and the generator (THR-1572) are what put deliberate spells in hands.',
    },
  },
  {
    id: 'seeded-spell-holders',
    producerSystem: WORLDGEN,
    consumerSystem: 'Effects & Conditions',
    intent: 'Every caster starts the world knowing and wielding a spell of their tradition, and the spells they carry are read by the systems that act on spells.',
    ulTerms: ['Spell'],
    mechanism: { kind: 'function', symbols: ['seedSpellKnowing', 'collectAttachmentEffects'], module: 'src/engine/seedAttachments.ts' },
    writeSites: ['src/engine/seedAttachments.ts', 'src/engine/worldSeed.ts', 'src/engine/spellGenerator/spellLibrary.ts'],
    readSites: [
      'src/data/undertaking-objects.ts',
      'src/engine/effects/effectWalker.ts',
      'src/engine/effects/effectSuppression.ts',
    ],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1572 extends the producer with the library path: buildSpellLibrary (worldSeed tail, immediately before seedSpellKnowing) derives each caster\'s tradition (casterTraditionOf: role themes × faction reach lean, hashed on the world seed and the caster\'s name), builds one library per tradition in use and mints the generated spells as shared definition nodes; seedSpellKnowing then seeds each caster from their tradition library\'s lowest tier by a hashed pick, recording `tradition` on the knows_spell edge. Measured, CLI tick 0: seed 42 medium 109/109 casters from a tradition library (0 via the cantrip), 198 spells across 33 traditions, 0 empty slots, 55 distinct seeded spells, top holder share 0.046 (bar SPELL_GEN_MAX_HOLDER_SHARE 0.2; before: one spell held by 100%); seed 99 medium 127/127, 180 spells across 30 traditions, 51 distinct, top share 0.071. Only step-arena spells are seeded, so no caster starts with map magic alone. Read-back: spellLibrary.test.ts › seeds every caster from their tradition library; the switch-off regression (no library → THR-1571\'s seeding byte for byte). THR-1571 S1. Before: the only writer of knows_spell was create × Power, which needs a caster in the deciding tier (one of 104 on seed 42), so no mortal in the world held a spell (census: knowsSpell 0, wieldSpell 0). After: seedSpellKnowing runs at the tail of seedWorld (after the living world, the first point every mortal exists) and writes knows_spell + has_trait with source seeded for every isCaster actor under SEEDED_CASTER_ROLES × SEEDED_SPELL_COVERAGE; sorted picks, no draws. Measured, CLI tick 0: seed 42 medium 109/109 casters seeded, 0 with more than one spell; seed 99 medium 127/127. All of them via the fallback (the lowest-tier template by id, Height Anchor), because no caster carries a sphere alignment — the generator (THR-1572) is what fills tradition shelves. Carried (fate-woven) spells ride the effect walker through the shared definition node, with their runtime state keyed per bearer (attachmentStateKey). Read-back: spellCasting.test.ts › The Wayfinding reveal and passive reach the wielder; a seal on one bearer silences only theirs.',
    },
  },
  {
    id: 'generated-spell-honest-vocabulary',
    producerSystem: AMBITIONS,
    consumerSystem: 'Effects & Conditions',
    intent:
      'A spell the world makes promises only what the engine does. A generated spell\'s carried effects pass the item generator\'s per-effect checks and the shared-node rule; its cast effects are live rows of the cast vocabulary (a cast must write); the library mints only spells the validator passed.',
    ulTerms: ['Spell'],
    mechanism: {
      kind: 'module-export',
      symbols: ['validateGeneratedSpell', 'SPELL_CAST_HONEST_VOCABULARY'],
      module: 'src/engine/spellGenerator/validateGeneratedSpell.ts',
    },
    writeSites: [
      'src/engine/spellGenerator/validateGeneratedSpell.ts',
      'src/data/spell-honest-vocabulary.ts',
    ],
    readSites: [
      'src/engine/spellGenerator/spellLibrary.ts',
      'src/engine/spellGenerator/readBack.ts',
    ],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1572. spellGenerator.gate.test.ts: for seeds 7, 42, 99 × all 34 traditions (612 spells), zero validator problems and zero read-back failures — carried spells are borne through has_trait and read back by the item read-back\'s readers (readBackEffects); deliberate spells are cast through resolveCast on success and failure from identical worlds, each write present after the landed cast and absent after the fizzle. Every one of the 24 surviving cores fires. The dishonest control batch fails: a cast duration, a doom_rate_multiplier, an enemy-filtered encounter cast, a notice no template answers, a stateful carried primitive, a carried self_remove (it deletes the shared definition node for every bearer), a holy tradition paying transgression.',
    },
  },
  {
    id: 'spell-template-resolves-from-graph',
    producerSystem: WORLDGEN,
    consumerSystem: 'Effects & Conditions',
    intent:
      'A generated spell\'s template lives on its definition node, and every site that needs a spell\'s template reads it through one resolver — authored first, then the node. No module-level registry outlives the world that minted it.',
    ulTerms: ['Spell'],
    mechanism: { kind: 'function', symbols: ['resolveSpellTemplate', 'spellDefinitionNode'], module: 'src/data/spell-templates.ts' },
    writeSites: ['src/data/spell-templates.ts', 'src/engine/spellGenerator/spellLibrary.ts'],
    readSites: [
      'src/data/undertaking-objects.ts',
      'src/engine/resolutionModifiers.ts',
      'src/engine/stepCast.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/engine/debugEncounterTools.ts',
      'src/engine/views/stage/buildStepCastModel.ts',
    ],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1572. The nine former getSpellTemplate production sites read resolveSpellTemplate(graph, id); authored ids resolve exactly as before. Live read: spellLibrary.test.ts › a generated deliberate spell casts through use × Power — success lands its condition, failure writes nothing (both arms); stepCast.wieldedDeliberateSpells offers generated spells to the step cast, and ?spell=<generated id> stamps one on @hero through applySpellStamp.',
    },
  },
  {
    id: 'spell-notice-reveals-through-hidden-marks',
    producerSystem: 'Effects & Conditions',
    consumerSystem: ENCOUNTERS,
    intent:
      'A dark art is noticed: casting a generated transgression spell (or first carrying a fate-woven one) places one forbidden_contact hidden mark on the caster, revealed later by the encounter families the tradition names.',
    ulTerms: ['Spell'],
    mechanism: { kind: 'state-field', symbols: ['placeSpellNotice', 'hiddenMarks'], module: 'src/engine/spellGenerator/notice.ts' },
    writeSites: ['src/engine/spellGenerator/notice.ts', 'src/engine/spellCasting.ts', 'src/engine/gameInit.ts', 'src/data/undertaking-objects.ts'],
    readSites: ['src/engine/hiddenMarks.ts', 'src/engine/encounterScoring.ts'],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1572. resolveCast returns CastResult.notice and places the mark through placeSpellNotice (state.hiddenMarks, the carrier the a-concealed-sale contract already names); one mark per caster per spell. Read-back: every transgression spell in the gate grid places exactly one mark and a second cast places none (readBack.ts); spellLibrary.test.ts › notice. The validator refuses a notice family that matches no template (familyMatchesTemplate over UNIFIED_ACTION_TEMPLATES), so evaluateMarkReveals can always reveal it. There is no general hidden-mark contract row; this one is scoped to spell notice.',
    },
  },
  {
    id: 'attachment-slot-caps-suppress',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Effects & Conditions',
    intent: 'Slot caps suppress overflow attachments via a single suppression seam.',
    mechanism: { kind: 'edge-prop', symbols: ['attachmentSlotResolver'] },
    writeSites: ['src/engine/attachmentSlotResolver.ts', 'src/engine/agentAttachments.ts'],
    readSites: ['src/engine/phaseSlotCaps.ts', 'src/engine/conditionOverflow.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `effectWalker is the single suppression seam. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'world-ref-opens-one-card',
    producerSystem: 'Attention, Chronicle & Narrative',
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'Anything the game names opens the same way. One router dispatches on WorldRefKind; the surface registry says what each kind opens; a kind with no row is a build failure, not a dead link (THR-1490, Law 21 as amended).',
    ulTerms: ['World object'],
    mechanism: {
      kind: 'function',
      symbols: ['SURFACE_BY_WORLD_REF', 'useRefRouter'],
      module: 'src/data/surface-registry.ts',
    },
    writeSites: ['src/data/surface-registry.ts', 'src/hooks/useRefRouter.ts'],
    readSites: [
      'src/components/Game/GameView.tsx',
      'src/components/Game/hooks/useNotificationNavigation.ts',
      'src/components/shared/EntityLink.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-12',
      evidence:
        'DetailModal + HoverCard mounted in GameView behind RefRouterProvider; the veil, the thread panel and notification click-through all route through it. surfaceRegistry.test.ts pins totality and reachability; refRouterAdapters.coverage.test.ts pins all three source vocabularies. __DEBUG.getSurfaceRegistry() reads the shipped record.',
    },
  },
  {
    id: 'content-ref-opens-codex-overlay',
    producerSystem: 'Attention, Chronicle & Narrative',
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'Authored content opens the same way world objects do, one tier shallower: a ContentRef opens a content card, and the codex overlay is that card\'s sheet where a category exists. World references never reach the codex and content never reaches a world sheet — THR-1315 kept rather than worked around (THR-1491).',
    ulTerms: ['Content object'],
    mechanism: {
      kind: 'function',
      symbols: ['SURFACE_BY_CONTENT_KIND', 'generateContentPage', 'resolveContentEntry'],
      module: 'src/data/surface-registry.ts',
    },
    writeSites: [
      'src/data/surface-registry.ts',
      'src/engine/contentPageGenerator.ts',
      'src/engine/contentEntryResolver.ts',
    ],
    readSites: [
      'src/hooks/useRefRouter.ts',
      'src/components/Game/GameView.tsx',
      'src/components/shared/EntityLink.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-13',
      evidence:
        'GameView wires openCodexEntry and codexHasEntry into the router; the sheet arm reaches the codex overlay for the ten catalogued kinds and falls back to the card otherwise. THR-1495 chartered four of the six that had none (legendary artifacts into Possessions; companions, ambitions and the nudge deck as their own categories) and recorded the ruling that withholds the other two, so encounters and omens are now the only null rows. contentPage.test.ts resolves every kind against the shipped catalogs and pins the two-condition CTA; surfaceRegistry.test.ts pins that no content kind routes to a world sheet and no world kind to the codex, and — new with THR-1495 — that each row claims a codex sheet exactly where the built codex actually holds the kind, measured rather than asserted.',
    },
  },
  // ─── `anchor-status-derived-from-surface-registry` is deliberately NOT a row here ───
  //
  // THR-1491 derives the anchor catalog's `linked` / `named` column from
  // `SURFACE_BY_WORLD_REF` and fails `generate-anchor-catalog` by name on a curated row
  // that contradicts it. That is a real contract, and the plan asked for it here — but it
  // cannot be stated in this map honestly: its consumer is
  // `scripts/generate-anchor-catalog.ts`, and `collectSources` walks `src/` only. A row
  // whose read site the scanner cannot see classifies LEAKED on every run, which would
  // mean carrying a permanent deferral ticket for a defect that does not exist — the exact
  // "green tests on a dead contract" pathology this map exists to kill, inverted.
  //
  // The contract is guarded where it lives instead: `assertCuratedStatusAgrees` runs in
  // `generate-anchor-catalog:check`, which is a required CI gate, and was falsified on
  // 2026-09-12 by curating `NodeType.companion` back to `named`. That is a stronger gate
  // than a map row, not a weaker one. Re-add the row only if this map's scanner is ever
  // widened past `src/`.
  {
    id: 'attachment-character-sheet-display',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent: 'The character sheet shows what an agent carries.',
    mechanism: { kind: 'function', symbols: ['getAgentAttachments'], module: 'src/engine/agentAttachments.ts' },
    writeSites: ['src/engine/agentAttachments.ts', 'src/engine/agentDetail.ts'],
    readSites: ['src/debug-bridge.ts', 'src/components/**'],
    verifiedLive: { date: '2026-07-23', evidence: `AttachmentsTab renders inside AgentProfileModal. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'attachment-domain-contributions',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Personality & Emergent Traits',
    intent:
      'Items raise Domain Capability tiers — a legendary blade makes its bearer mightier on the Prowess tab and in encounter eligibility.',
    ulTerms: ['Domain Capability', 'Attachment'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['stat_contribution', 'collectStatContributions', 'domainContributions'],
    },
    writeSites: [
      'src/data/reward-attachment-catalog.ts',
      'src/data/starter-attachments.ts',
      'src/data/artifact-templates.ts',
      'src/data/anomaly-reward-catalog.ts',
    ],
    readSites: ['src/engine/domainCapability.ts', 'src/engine/effects/effectQueries.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'THR-718 finished the effects[] migration: a `stat_contribution` primitive (effects.ts) is summed by `collectStatContributions` (effectQueries.ts) and added inside `computeRawScore`\'s possesses/bonded_to artifact walk (domainCapability.ts). 9 catalog entries across all bands carry real contributions (artifact-templates ×3 legendary, starter ×4, anomaly ×2) — both-side symbol hits: `stat_contribution` on write (catalogs) + read (effectQueries), `collectStatContributions` on read (domainCapability + effectQueries). Legacy `domainContributions` node-prop read preserved for traits/resources. Unit + hook + content-band tests green.',
    },
  },
  {
    id: 'companion-capability-contribution',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'A companion travelling with a mortal raises that mortal\'s per-Reach raw score, and earns a factor line under their own name.',
    mechanism: {
      kind: 'edge-prop',
      symbols: ['accompanies', 'domainContributions', 'getCompanions'],
      module: 'src/engine/companions.ts',
    },
    writeSites: ['src/engine/companions.ts', 'src/data/companion-templates.ts'],
    readSites: ['src/engine/domainCapability.ts', 'src/engine/agentDetail.ts', 'scripts/cli.ts'],
    verifiedLive: {
      date: '2026-08-14',
      evidence:
        'THR-1096: `computeRawScore` and `getTopContributors` both walk `accompanies` alongside `possesses`/`bonded_to`. Proven against the real pipeline (initializeGameState → runTick ×3, seed 42) in companionsIntegration.test.ts: minting `companion.wayfarer` raises the bearer\'s stone raw score by exactly the template\'s +2 and adds a contributor row under the minted personal name; `companion.sellsword-band` raises iron — the bonus `hire-mercenaries` never granted before this ticket, when it minted an off-schema `attachment` node carrying an unread `ironCapability: 30`. Removal returns the score. Both-side symbol hits: `accompanies` on write (companions.ts) + read (domainCapability.ts); `getCompanions` on read (agentDetail.ts, cli.ts).',
    },
  },
  {
    id: 'attachment-edge-modifiers',
    producerSystem: ATTACHMENTS,
    consumerSystem: 'Personality & Emergent Traits',
    intent: 'Items modify agent attributes ("+0.15 star" on the Starweave Cloak).',
    mechanism: { kind: 'edge-prop', symbols: ['collectModifiers', 'getModifiedValue'], module: 'src/engine/modifiers.ts' },
    writeSites: ['src/engine/modifiers.ts'],
    readSites: ['src/engine/visibility.ts'],
    badgeOverride: {
      badge: 'LEAKED',
      reason:
        'The module has exactly one production importer (visibility.ts, `getModifiedValue`) and it only ever asks for `los_range`. Capability attributes are written but never queried — argument-level deadness a symbol check cannot see. THR-723 (2026-08-06) removed one writer: `attachmentTierAdvancement` no longer scales Reach-domain keys, only non-Reach ones like `los_range`. The seed writers remain — `gameInit.ts` (4 First-agent possessions) and `seedAttachments.ts` still stamp reach-keyed bags nothing reads — so the row stays LEAKED, now deferred to THR-997.',
      deferralTicket: 'THR-997',
    },
    deferralTicket: 'THR-997',
  },
  {
    // THR-722 retired the `possesses`-edge `grants[]` property that used to carry this
    // intent (zero readers, field deleted from PossessionEdgeProperties). The authored
    // payload — cavalry_charge, rapid_retreat, intimidate, dark_ferocity — moved onto the
    // `effects[]` substrate as `trait_grant`, joining the ~20 catalog entries already there.
    // THR-737 closed the consumer gap: `collectGrantedTraits` is the aggregate wrapping
    // `hasGrantedTrait`, and the three production trait gates now union it with their
    // has_trait-edge keys, so a granted trait gates content exactly like an owned one.
    id: 'attachment-trait-grant-effects',
    producerSystem: ATTACHMENTS,
    consumerSystem: ENCOUNTERS,
    intent: 'Items grant abilities to their bearer (e.g. cavalry_charge).',
    ulTerms: ['Attachment', 'Trait'],
    // THR-786 repointed the read symbol. Until then the declared symbols were
    // `['trait_grant', 'hasGrantedTrait']`, and the only thing matching either of them
    // at a read site was a *comment* in `encounterFilterPipeline.ts` mentioning
    // `trait_grant` — rewriting that comment during the predicate migration turned the
    // row LEAKED and exposed that its evidence had never been code. `collectGrantedTraits`
    // is the aggregate every consumer actually calls (import + call at all four read
    // sites), so it is the honest symbol. `trait_grant` stays for the write side, where
    // the authored payload really does carry `type: 'trait_grant'`.
    mechanism: { kind: 'node-prop', symbols: ['trait_grant', 'collectGrantedTraits'] },
    writeSites: [
      'src/data/starter-attachments.ts',
      'src/data/reward-attachment-catalog.ts',
      'src/data/anomaly-reward-catalog.ts',
      'src/engine/gameInit.ts',
    ],
    readSites: [
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/spellActivation.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/worldSeed.ts',
    ],
    verifiedLive: {
      date: '2026-07-26',
      evidence:
        'THR-737. `collectGrantedTraits` (effectQueries.ts) wraps `hasGrantedTrait` and is consumed by all three production trait gates: encounter eligibility (encounterFilterPipeline `requiredTraits` + `blockedByTraits`), spell prerequisites (spellActivation `traitKeys`), and ambition eligibility (ambitionTick `buildAmbitionAgentSnapshot` + worldSeed initial assignment). Non-vacuous by live payload intersection: `artifact-templates.ts` grants `master_smith` via `trait_grant`, and `ambition-templates.ts` consumes it on `ambition_forge_legend` — as a `boostingTraits` entry since THR-1348 (2026-09-22; it was the `requiredTraits` gate, which no seed could ever satisfy because the Anvil is a tier-4 cursed artifact `seedPossessions` never deals, so the ambition had zero holders on every seed). `grantedTraitConsumers.test.ts` asserts the boosting side: the granted key reaches the snapshot and `scoreDesirability` ranks the ambition higher with the Anvil than without, on one fixed stream. Re-verified 2026-07-26 under THR-786: all four consumers now reach the granted set through `collectBearerTraitRefs({ grantedTraits })`, covered by the site-1/4/5/6 granted-trait cases in `__tests__/contracts/traitPredicate.contract.test.ts`.',
    },
  },
  {
    id: 'attachment-on-use-triggers',
    producerSystem: ATTACHMENTS,
    consumerSystem: ENCOUNTERS,
    intent: 'Items break, deplete, or curse their bearer on use — authored consequence for carrying power.',
    // THR-719 re-pointed this contract off the retired `onUseTriggers`/
    // `attachmentTriggers.ts` pair (deleted) onto the production-wired
    // `action_trigger` primitive. The dead symbols are gone from the row by
    // design — leaving them would keep the evidence key pointing at a corpse.
    mechanism: {
      kind: 'node-prop',
      symbols: ['action_trigger', 'checkAndFireActionTriggers', 'applyActionTriggerPayloads'],
      module: 'src/engine/effects/actionTriggerPayloads.ts',
    },
    writeSites: ['src/data/starter-attachments.ts', 'src/data/anomaly-reward-catalog.ts'],
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/orchestrator.ts',
      'src/engine/phaseMovement.ts',
      'src/engine/effects/actionTrigger.ts',
    ],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'Both sides carry live symbol hits. Producer: 9 authored `action_trigger` entries across starter-attachments.ts + anomaly-reward-catalog.ts (port-completeness test asserts the count and that every condition_grant names an existing node). Consumer: `checkAndFireActionTriggers` is called from unifiedActionResolution.ts (ladder-mapped outcome bands), orchestrator.ts, and phaseMovement.ts; the graph-affecting payloads are executed by `applyActionTriggerPayloads` at all three sites. Value-level check: the granted has_trait edge carries `ticksRemaining`, the field `decayConditions` actually counts down (asserted in actionTriggerOnUse.test.ts + the ported lifecycle integration test). THR-1484 corrects the second half of this note: `durationTicks` is NOT inert. It is the authored total `readEdgeDuration` (agentAttachments.ts) reads and the denominator the Duration row and progress bars divide by — it has been live since THR-784. Two other writers spelled that total `totalTicks`, which no reader consumes, and everything they granted rendered with a blank Duration row; all three writers now agree on `durationTicks`, pinned by conditionDurationContract.test.ts.',
    },
  },
  {
    id: 'attachment-activated-effects',
    producerSystem: ATTACHMENTS,
    consumerSystem: ENCOUNTERS,
    intent: 'Player-activated item powers (ActivatedAbility).',
    mechanism: { kind: 'node-prop', symbols: ['activatedEffects'] },
    writeSites: ['src/data/artifact-templates.ts', 'src/types/attachments.ts'],
    readSites: [],
    deferralTicket: 'THR-720',
  },
  {
    id: 'attachment-tier-advancement',
    producerSystem: ATTACHMENTS,
    consumerSystem: ATTACHMENTS,
    intent: 'Tier advancement strengthens an item over time.',
    mechanism: {
      kind: 'function',
      symbols: ['advanceAttachmentTier', 'canAdvanceTier'],
      module: 'src/engine/attachmentTierAdvancement.ts',
    },
    writeSites: ['src/engine/attachmentTierAdvancement.ts'],
    // Was `['src/engine/orchestrator.ts']` until THR-723 — a transcribed intention,
    // not a verified read. The orchestrator has never imported this module.
    // THR-996 supplied the real one: the `advance_artifact_tier` GraphOp, which
    // `artifact.enchant` / `artifact.empower` fire on a successful step.
    readSites: ['src/engine/graphOpExecutor.ts'],
    // Correction to the hand audit (THR-717 implementation, 2026-07-23): the canon
    // page badged this 🟠 PARTIAL on the assumption that advancement runs and merely
    // feeds the dead `modifiers` stat path. Tier 1 shows worse — the module's only
    // importer is its own test, so advancement never runs at all. Left to the
    // mechanical verdict rather than pinned, because the mechanical read is the
    // accurate one.
    //
    // THR-723 (2026-08-06) closed half of that: the resolver now scales the artifact's
    // `stat_contribution` effects — the live substrate `computeRawScore` reads — instead
    // of the dead edge `modifiers`, clamped to ITEM_STAT_BAND_LEGENDARY. So its *output*
    // is no longer wasted.
    //
    // THR-996 (2026-08-10) closed the other half on Christian's verdict ("Turn the
    // enchantment system on", 2026-08-06): `advance_artifact_tier` is the production
    // caller, fired by `artifact.enchant` (Veil) and `artifact.empower` (Iron) on a
    // successful step. Both ends of the contract are now live, so the row carries no
    // deferral. The authored per-tier cost/difficulty ramp remains unexpressible in a
    // static step — that is THR-1073, a tuning gap, not a broken contract.
  },

  // ── Attachments → inbound ─────────────────────────────────────────────────
  {
    id: 'attachment-encounter-rewards',
    producerSystem: ENCOUNTERS,
    consumerSystem: ATTACHMENTS,
    intent: 'Encounters grant rewards, which become possessions — by random draw from the pool, or as an authored consequence naming one template.',
    // Two entry points, one write path. `assembleRewardPool` is the draw; THR-1110's
    // `attachment_grant` aftermath effect calls the instantiators directly, so an
    // author can name the thing instead of weighting a category.
    // THR-1520: the pool now reads the recipient's own `possesses` / `has_trait` edges
    // back — `heldTemplateIdsOf` — so the write path this contract records is also a
    // read path of its own output: a template the bearer holds is never drawn for them
    // again. The world carve additionally refuses the instances this contract mints
    // (`properties.source === REWARD_EDGE_SOURCE`) as candidates, because a clone wears
    // the template's type and tags and the by-type scan had been offering every mortal's
    // prize back to the pool. `assembleRewardPoolDetailed` is the same assembly with the
    // dedup bookkeeping (`excludedIds`, `bearerAdmitted`) the traces and levers read.
    // THR-1626: the draw path gained a second producer for the possession it hands over.
    // After the pool's pick, on a prize draw only, `drawSeededReward` asks
    // `tryGeneratedReward` (itemGenerator/rewardMinting.ts) whether a generated `found`
    // thing stands in for an eligible Storied or Mythic artifact; on a substitution the
    // possession is minted by `mintGeneratedItem` instead of cloned by `instantiateReward`.
    // The entry points and every unsubstituted draw's write path are unchanged.
    mechanism: {
      kind: 'function',
      symbols: ['assembleRewardPool', 'assembleRewardPoolDetailed', 'heldTemplateIdsOf', 'instantiateReward', 'instantiateAgreementReward'],
      module: 'src/engine/rewardPool.ts',
    },
    // THR-1672: a teaching book teaches its new holder on the way in (`onItemAcquired`,
    // after the `possesses` write), and a spell-definition template routes to `grantSpell`
    // instead of being cloned; the reward line reads `taughtSpellName` back.
    // THR-1999: an agreement edge `instantiateAgreementReward` writes is removed by
    // `expireAgreements` (orchestrator phase 6.625c) once `acquiredTick + ticksRemaining`
    // is reached — the reward path's term now ends on the graph, not only at read time.
    // THR-2023: a second remover — an encounter's `debt_settle` band row (`settleDebt`)
    // removes the oldest live debt owed to a creditor before its term (paid or written off).
    writeSites: ['src/engine/rewardPool.ts', 'src/types/attachments.ts', 'src/engine/itemGenerator/rewardMinting.ts', 'src/engine/spellGrant.ts', 'src/engine/agreementExpiry.ts', 'src/engine/debtSettle.ts'],
    readSites: [
      'src/engine/orchestrator.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/contentQueryBearer.ts',
    ],
    verifiedLive: { date: '2026-08-14', evidence: `possesses edges grow 7→82 over 120 ticks (seed 42, medium). Authored arm (THR-1110): the crossroads accept path writes one agreement edge binding the actor to the materialized stranger, 132-tick term (seed 42, medium, CLI). ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'thread-luck-protection',
    producerSystem: PROGRESSION,
    consumerSystem: ENCOUNTERS,
    intent: 'A thread from the player\'s god marks a mortal as the player\'s own, and the player\'s own mortals get fair luck: their d100 comes from a marble bag and a hidden deadline ends any Legendary drought (Game Design Laws § I).',
    // THR-1889. `luck.ts` reads the `thread` edge (source must be `state.ascendantId`,
    // so rivals' mortals stay on plain dice) and keeps its memory as counts on the
    // mortal (`properties.luck`). Three roll sites deal from the bag right before
    // `resolveStepCore`; `drawSeededReward` reads and advances the deadline for its
    // three callers, which pass `playerAscendantId`.
    mechanism: {
      kind: 'function',
      symbols: ['drawLuckRoll', 'isLegendaryDue', 'recordLegendaryWin', 'isLuckProtected'],
      module: 'src/engine/luck.ts',
    },
    writeSites: ['src/engine/luck.ts'],
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/undertakingCheckpoints.ts',
      'src/engine/fights/opposedRoll.ts',
      'src/engine/rewardPool.ts',
    ],
    verifiedLive: { date: '2026-10-14', evidence: 'Seeds 42 and 7 (medium, the First bonded by devSeedTheFirst), 300 ticks: the First\'s d100 was dealt from its bag 71 and 113 times (`luck.bag_roll` traces; `properties.luck.bagDraws` agrees), and on seed 7 a Legendary cycle closed naturally after 12 wins against a deadline of 45 (`luck.legendary_cycle`, tick 188). Every traced bag roll belonged to the First, the one threaded mortal.' },
  },
  {
    id: 'attachment-worldgen-starters',
    producerSystem: 'Agent Lifecycle',
    consumerSystem: ATTACHMENTS,
    intent: 'Worldgen seeds starting possessions so agents begin already carrying history.',
    mechanism: { kind: 'function', symbols: ['seedAttachments'], module: 'src/engine/seedAttachments.ts' },
    writeSites: ['src/engine/seedAttachments.ts'],
    readSites: ['src/engine/worldSeed.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `7 possesses edges present at tick 0. ${AUDIT_EVIDENCE}` },
  },

  // ── Ambitions ─────────────────────────────────────────────────────────────
  {
    id: 'ambition-acquisition',
    producerSystem: 'Agent Lifecycle',
    consumerSystem: AMBITIONS,
    intent: 'Agents acquire ambitions at worldgen, birth, the binder mint, the mint lane, re-evaluation and the Kindled Ambition card — every route through one graph-writing helper.',
    ulTerms: ['Ambition', 'Spotlight tier'],
    mechanism: { kind: 'function', symbols: ['assignInitialAmbitions', 'assignAmbitionToActor', 'pullHolderIntoSpotlight'] },
    writeSites: ['src/engine/ambitionAssignment.ts', 'src/engine/spotlightPull.ts'],
    readSites: [
      'src/engine/worldSeed.ts',
      'src/engine/agentLifecycle.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/gameInit.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/binding/mintInhabitant.ts',
    ],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        `pursues edges grow 32→225 over 120 ticks, 182 active. ${AUDIT_EVIDENCE}. Re-verified 2026-09-22 under THR-1348: the two inline \`pursues\` writers in ambitionTick (mint-to-holder, re-evaluation) and the worldSeed / gameInit / agentLifecycle writers all route through \`assignAmbitionToActor\`; \`ambitionAssignment-routing.test.ts\` pins the edge and node property bags byte-identical (JSON.stringify) to the inline shapes and proves a re-evaluated notable is pulled — which only the routed helper can do. Seed 42/99 medium 150 ticks: 187 / 194 undertaking starts, census PASS on both seeds.`,
    },
  },
  {
    id: 'strategic-ambition-pulls-holder-into-spotlight',
    producerSystem: AMBITIONS,
    consumerSystem: 'Agent Lifecycle',
    intent:
      'Attention follows ambition (THR-1348): a strategic-profiled ambition assigned below the spotlight pulls its holder into the deciding tier and swaps out the least-recently-witnessed spotlight mortal with no strategic ambition, so the world\'s builders are the mortals the player can watch and the attention budget stays flat. When nobody without a strategic want can make room, an unwatched builder steps back (THR-1523): a strategic-want holder with no witnessed scene and no undertaking progress for SPOTLIGHT_UNWATCHED_BUILDER_TICKS, never travelling, followed or threaded, at most one per window; the retained dead hold no slot and a mortal is pulled once per batch. A notable’s graduation is the second door into the same budget (THR-1653): `phaseNpcGraduation` admits through `admitToSpotlight` — swap, else overflow, else refused `budget` and left notable to retry — and the ledger names the door.',
    ulTerms: ['Spotlight tier', 'Ambition'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['spotlightTier', 'spotlightPulledTick', 'spotlightPullDemotedId', 'lastWitnessedTick', 'spotlightUnwatchedDemotedTick', 'spotlightPullVia', 'pullHolderIntoSpotlight', 'admitToSpotlight', 'rankedDemotionCandidates', 'demoteToTier', 'isAutonomousDecisionActor'],
      module: 'src/engine/spotlightPull.ts',
    },
    writeSites: ['src/engine/spotlightPull.ts', 'src/engine/npcGraduation.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: [
      'src/engine/strategicKindReachability.ts',
      'src/engine/phaseAgentDecision.ts',
      'src/components/Game/hexMapAgentVisibility.ts',
      'src/engine/views/subjects/placeRows.ts',
      'scripts/kind-reachability.ts',
      'scripts/undertaking-census.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1348 landing census (`npm run census:reachability -- --seeds 42,99,7`, 40 ticks, medium): merchant-expansion reachable on 2 of 3 seeds (baseline 1 of 3) — seed 99 reaches it through `born_lc_10 ← ambition_dominate_trade` pulled at tick 3; pulls named per seed 2 / 2 / 2 (all net-additive within the allowance of 2) and refusals 6 / 20 / 24, all `budget`. `census:undertakings` 150 ticks: seed 42 3 pulled (1 swapped), seed 99 2 pulled; starts per mortal 6.0 / 5.2 (floor 4; baseline 5.7 / 4.1), verdict PASS both seeds (baseline and the pull-off arm both FAIL seed 99 variety). `measure:tick-cost` medium steady: 79→85 ms (seed 42), 111→122 ms (seed 99), under the +25 % criterion. Heavy `undertakingCapabilityGrowth.live` arm (small map) green at 19 growth-paying completions — it read 10 with a flat overflow of 2, which is why the overflow is a share of the deciding population. Unit: `spotlightPull.test.ts` (19), `spotlightPull-lever.test.ts`, `spotlightPull-capabilityPath.test.ts`, `ambitionAssignment-routing.test.ts` (5); hex-map admission asserted through `shouldRenderIndividualOnHexMap`. Re-verified 2026-09-24 under THR-1523 (unwatched builders step back): `census:undertakings` 150 ticks PASS both seeds — seed 42 3 pulled (1 swapped, 2 net-additive), 138 refusals across 116 mortals (was 215 per want), seed 99 4 pulled (1 swapped, 3 net-additive), 144 across 114 (was 235); at 300 ticks the class fires (seed 42 2 unwatched swaps, seed 99 1; 1 of 14 / 1 of 17 worldgen protagonists stepped back, kill criterion 30 %). `census:reachability -- --seeds 42,99,7` keeps merchant-expansion reachable on 2 of 3. `measure:tick-cost` medium steady within noise of main (seed 42 101 vs 109 ms, seed 99 152 vs 168 ms). Unit: `spotlightPullUnwatched.test.ts` (21). Re-verified 2026-09-28 under THR-1653 (graduation shares the budget): `readers/graduation-budget.ts 42,99 200` — deciders t0→t200 20→19 · 23→20, invariant bound 24 · 28 holds, 0 graduations on both arms (the curves are identical flag on and off); `readers/reach.ts 42,99 200` drawable fired 127 of 514 (floor 121); `readers/attended.ts 42,99 150` The First’s longest gap 25 · 21 ticks (ceiling 30), firing rows identical flag on and off. Unit: `npcGraduation.test.ts` THR-1653 block (4).',
    },
  },
  {
    id: 'ambition-progress-milestones',
    producerSystem: AMBITIONS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent: 'Ambitions progress and complete, firing milestone events the player sees.',
    mechanism: { kind: 'function', symbols: ['phaseAmbitionProgress'] },
    writeSites: ['src/engine/phases/ambitionProgress.ts'],
    readSites: ['src/engine/ambitionTick.ts', 'src/engine/phases/index.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `15-tick cadence; milestone events observed firing. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'sphere-pressure-credits-mandate',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Mandate',
    intent:
      'Only the god\'s own hand fills the Mandate (THR-2081). `phaseSpherePressure` credits the god\'s magnitude share of each level-up in the Mandate\'s two spheres (a push is the god\'s by `causedBy`, a god-only source, or the scene of a mortal the god threads) and the rival/doom share of an erosion (not doom\'s world-wide stage tide: THR-2090 `isMandateOpposition`), weighted as the world total weighs the entity, into `pendingMandateCredits`; `phaseMandate` folds them into `mandateState.godLedger`, a debit taking back at most what the god holds there.',
    ulTerms: ['Victory Mandate', 'Sphere'],
    mechanism: { kind: 'function', symbols: ['mandateCreditsFor', 'applyMandateCredits'], module: 'src/engine/mandateLedger.ts' },
    writeSites: ['src/engine/phaseSpherePressure.ts'],
    readSites: ['src/engine/phaseMandate.ts'],
  },
  {
    id: 'threaded-chapter-credits-mandate',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Mandate',
    intent:
      'A bound mortal\'s deeds fill the Mandate (THR-2208). When a mortal the god threads closes a chapter, `mandateDeedForChapter` (in `executeStepResult`, on the resolving step) credits each Mandate sphere `(chapter sphereAffinity is that sphere ? MANDATE_DEED_BASE_POINTS : 0) + essence paid in it on the chapter\'s cards × MANDATE_DEED_POINTS_PER_ESSENCE`, times the band\'s `MANDATE_DEED_BAND_FACTOR`, stores it on the action as `mandateDeedCredits` with one aftermath row, and `phaseUnifiedActionProgress` queues it on `pendingMandateCredits` (`source: \'deed\'`). `phaseMandate` folds it the same tick, rolls the one-day `recentLedgerMoves` window the trend word reads, and lists the deed in `recentDeeds`. Spend in any other sphere credits nothing.',
    ulTerms: ['Victory Mandate', 'Sphere', 'Thread'],
    mechanism: { kind: 'function', symbols: ['mandateDeedForChapter', 'mandateDeedCredit', 'rollLedgerWindow'], module: 'src/engine/mandateLedger.ts' },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/phaseMandate.ts', 'src/engine/views/subjects/godSheet.ts'],
  },
  {
    id: 'god-place-cast-credits-mandate',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Mandate',
    intent:
      'A place the god tends fills the Mandate by what it cost (THR-2249). When the ascendant\x27s own `source === "player"` cast on a place (either location tier) resolves, `mandateCastForPlace` (in `executeStepResult` and the no-roll end, on the resolving step, beside `mandateDeedForChapter`, which never credits the ascendant) credits the sphere the cast was charged from (`castSphere`, stamped by `preparePlayerCast`; else the template\x27s `sphereAffinity`), when it is a Mandate sphere, `essencePaid × MANDATE_CAST_POINTS_PER_ESSENCE × MANDATE_DEED_BAND_FACTOR[band]`, keyed to the place, as `mandateDeedCredits` with one aftermath row (`source: "cast"`). It rides the deed pipe: `phaseUnifiedActionProgress` queues it on `pendingMandateCredits` and `phaseMandate` folds it once, the same tick. The pressure level-up credit is unchanged; casts never join `recentDeeds`.',
    ulTerms: ['Victory Mandate', 'Sphere', 'Place', 'Essence'],
    mechanism: { kind: 'function', symbols: ['mandateCastForPlace', 'mandateCastCredit', 'pendingMandateCredits'], module: 'src/engine/mandateLedger.ts' },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/phaseMandate.ts'],
  },
  {
    id: 'nudge-commit-records-mandate-sphere-spend',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Mandate',
    intent:
      'The nudge commit records what each sphere paid (THR-2208). `spendNudgeEssence` returns the per-sphere split (`bySphere`); the commit in `GameView.handleCommitNudges` sums it onto the chapter\'s `mandateSphereSpend` through `addMandateSphereSpend`. Read once, by `mandateDeedForChapter`, when the chapter closes.',
    ulTerms: ['Victory Mandate', 'Sphere', 'Essence'],
    mechanism: { kind: 'state-field', symbols: ['mandateSphereSpend'] },
    writeSites: ['src/components/Game/GameView.tsx'],
    readSites: ['src/engine/unifiedActionResolution.ts'],
  },
  {
    id: 'god-card-push-lands-in-town-place',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Mandate',
    intent:
      'Town cards reach the Mandate (THR-2094). The resolved card push in `phaseUnifiedActionProgress` scales by the god\'s price (`godPushScale`: `min(GOD_PUSH_ESSENCE_CAP, max(1, essenceCost))`, a look 3 and a working 6; mortal casts unchanged) and carries `pushScale`; in `phaseSpherePressure`, right after the hex resolver, `resolveTownPressureTargets` re-aims the god\'s push at a `GOD_PUSH_TOWN_SUBTYPES` town onto its Place holding least of the sphere (ties by id), setting `aimedAtId` and tracing `sphere_pressure.town_resolved`. The card\'s own effects stay on the town, and while `GOD_PUSH_TOWN_KEEPS_ECHO` holds an unscaled copy of the push (`townEcho`) stays on it too, so the town\'s Dominion reads move as before; `isGodCausedPush` never counts that copy, and `phaseSpherePressure` credits the town as if the copy were absent (re-resolved without it), so the Mandate credits the card only on the Place.',
    ulTerms: ['Victory Mandate', 'Sphere', 'Place'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveTownPressureTargets'],
      module: 'src/engine/townPressureTarget.ts',
    },
    writeSites: ['src/engine/unifiedActionResolution.ts', 'src/engine/townPressureTarget.ts'],
    readSites: ['src/engine/phaseSpherePressure.ts'],
  },
  {
    id: 'mandate-milestone-prose-narrates-transitions',
    producerSystem: 'Mandate',
    consumerSystem: NARRATIVE,
    intent:
      'The campaign spine narrates its own turns — a mandate stage advance, completion or failure reads in the authored voice of that mandate, not a generated stub.',
    ulTerms: ['Victory Mandate'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveMilestoneProse', 'MANDATE_MILESTONE_PROSE'],
      module: 'src/engine/mandateMilestoneProse.ts',
    },
    writeSites: ['src/data/mandate-remembrance-prose.ts', 'src/data/mandate-content.ts'],
    readSites: ['src/engine/mandateMilestoneProse.ts', 'src/engine/phaseMandate.ts'],
    verifiedLive: {
      date: '2026-09-12',
      evidence:
        'THR-1198 closed the producer half. The fork was ruled for remembrance, so the prose is now keyed to the two ids a live game mints — remembrance.{hunger} (identity path) and remembrance.{primary}_{secondary}, the latter resolved through the primary sphere family because its own key space is 132 ordered pairs. Live CLI proof, seed 42 / map medium, tick 75: mandate_milestone_prose trace reads `Mandate "Chaos Ascendancy" narrates its setup_to_escalation beat from authored prose (remembrance.sphere.chaos.setup_to_escalation)` — authored: true, the branch that had never fired. The 48 template strings and generateMandate were retired in the same change rather than left as data with no reader.',
    },
  },
  {
    id: 'ambition-biases-encounter-choice',
    producerSystem: AMBITIONS,
    consumerSystem: ENCOUNTERS,
    intent: 'An agent\'s ambitions bias which encounters they choose — motive drives action.',
    mechanism: { kind: 'function', symbols: ['applyAmbitionBoost'] },
    writeSites: ['src/engine/ambitionBoost.ts'],
    readSites: ['src/engine/agentSelection.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `applyAmbitionBoost feeds encounterScoring in the decision pipeline. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'ambition-motive-receipts',
    producerSystem: AMBITIONS,
    consumerSystem: 'Omens & Atmospheric Pressure',
    intent: 'Ambitions explain motives — receipts carry ambition provenance into foreshadowing.',
    mechanism: { kind: 'trace', symbols: ['ambitionBoost'] },
    writeSites: ['src/engine/encounterScoring.ts', 'src/engine/agentSelection.ts'],
    readSites: ['src/engine/foreshadowing/**'],
    verifiedLive: { date: '2026-07-23', evidence: `ambitionBoost term appears in motiveReceipt provenance. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'faction-ambitions-drive-action',
    producerSystem: AMBITIONS,
    consumerSystem: 'Factions & Succession',
    intent: 'Faction ambitions drive faction action and render on the faction sheet.',
    mechanism: { kind: 'function', symbols: ['factionAmbitions'], module: 'src/engine/factionAmbitions.ts' },
    writeSites: ['src/engine/phases/factionAmbitions.ts'],
    readSites: ['src/engine/phases/index.ts', 'src/engine/factionGovernanceVerbs.ts', 'src/engine/phaseControlEffects.ts'],
    verifiedLive: { date: '2026-07-23', evidence: `FactionSheet.activeAmbition renders; faction phases consume. ${AUDIT_EVIDENCE}` },
  },
  {
    id: 'ambition-player-visibility',
    producerSystem: AMBITIONS,
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent: 'The player can see what a mortal is striving for.',
    ulTerms: ['Ambition', 'Interaction Depth'],
    mechanism: { kind: 'function', symbols: ['getAgentIntents', 'visibleJourneyIntents'] },
    // agentDetail.ts builds AgentInfoCardData.intents (getAgentIntents); the person
    // sheet's ambitions section and "What they want most" read it through the one
    // gate, visibleJourneyIntents. THR-2192 retired src/engine/strands.ts, whose
    // getAmbitionsStrand lost its last reader when THR-1956 deleted StrandView.
    writeSites: ['src/engine/agentDetail.ts'],
    readSites: ['src/engine/views/subjects/personRows.ts'],
    verifiedLive: {
      date: '2026-11-08',
      evidence:
        'THR-2192: the person sheet (Inspector person page) renders the ambitions section and the thread column\'s "What they want most" from visibleJourneyIntents(card, knowledge) in personRows.ts, over card.intents written by getAgentDetail in agentDetail.ts. The gate is THR-721\'s: AMBITION_PRIMARY_INTERACTIONS = 1 or a readable intention (readIntentionFromCard).',
    },
  },
  {
    id: 'ambition-completed-history',
    producerSystem: AMBITIONS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent: 'Completed ambitions accumulate into a readable history of who an agent became.',
    mechanism: { kind: 'function', symbols: ['completedAmbitions', 'getCompletedAmbitions'] },
    writeSites: ['src/engine/agentDetail.ts'],
    readSites: ['src/engine/views/subjects/personRows.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'THR-721: getCompletedAmbitions (agentDetail.ts) walks completed `pursues` edges and populates AgentInfoCardData.completedAmbitions; ChronicleTab §Completed Ambitions renders it (replacing the "will appear here" placeholder). The missing consumer this row named now exists; browser-verified at 1920×1080.',
    },
  },

  // ── Coupling assessment 2026-07-23 — pre-seeded by the Fable design session ──
  // (Docs/audits/2026-07-23-simulation-coupling-assessment.md). Each row is a
  // documented break; the executor's ticket is literally "turn these rows green".

  {
    id: 'secrets-generation',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Secrets & Favors',
    intent: 'Secrets are born from scenes — mortals learn things about each other worth holding.',
    ulTerms: ['Encounter', 'Aftermath'],
    mechanism: { kind: 'function', symbols: ['generateSecret', 'createSecretEdge'] },
    writeSites: ['src/engine/orchestrator.ts', 'src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/secretsFromResolution.ts', 'src/engine/secretGeneration.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence:
        'THR-724: `secretsFromResolution.ts` reads `secretDiscovery`/`favorGeneration` template metadata at the newly-resolved transition in orchestrator.ts — the live seam (the legacy read site walks `encounterProgress`, empty all run). 120-tick CLI run, seed 42 / medium: 18 `knows_secret_of` + 2 `owes_favor` edges born, across 4 distinct sources (confession, observation, spy_debrief, tavern_gossip); baseline on the same seed was 0/0.',
    },
  },
  {
    id: 'secrets-consequences',
    producerSystem: 'Secrets & Favors',
    consumerSystem: 'Encounters & Dilemmas',
    intent: 'A revealed secret or broken favor has consequences — feuds ignite, sentiment shifts, leverage bites.',
    mechanism: {
      kind: 'function',
      symbols: ['applySecretRevelationConsequences', 'applyFavorBreakingConsequences', 'revealBestSecret'],
      module: 'src/engine/secretsFavorsConsequences.ts',
    },
    writeSites: ['src/engine/secretsFavorsConsequences.ts'],
    readSites: ['src/engine/phaseSecretsFavors.ts', 'src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence:
        'THR-724: the duplicate fork is resolved — `secretsConsequences.ts` deleted, its additive confession penalty and subject-to-audience sentiment migrated into the survivor. Two production callers now exist: the autonomous revelation pass in `phaseSecretsFavors.ts`, and `revealBestSecret` from the `reveal_secret` resolution intercept. 120-tick CLI run, seed 42 / medium: 4 of 18 secrets revealed with trust/sentiment deltas and a chronicle line naming the subject.',
    },
  },
  {
    id: 'secrets-player-verbs-reachable',
    producerSystem: 'Ascendant Beats & Progression',
    consumerSystem: 'Secrets & Favors',
    intent:
      'The god can plant and reveal secrets — the Eye identity’s signature verbs enter the hand via a beat grant (player-loop links 2–4).',
    mechanism: { kind: 'function', symbols: ['action.secrets.plant_secret', 'action.secrets.reveal_secret'] },
    writeSites: ['src/data/ascendant-beat-content.ts', 'src/data/ascendant-pool-beat-templates.ts'],
    readSites: ['src/data/unified-action-templates.ts', 'src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence:
        'THR-724: `beat.pool.invest.the_unveiled_eye` grants both ids; `__DEBUG.listUnreachableActions()` no longer lists them. Link 3 verified rather than assumed — `plant_secret` writes a `knows_secret_of` edge via the existing graph-executor case, and `reveal_secret` now routes through the resolution intercept so it applies real consequences instead of only flipping the `revealed` flag.',
    },
  },
  {
    id: 'economy-context-scene-scoring',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'Encounters & Dilemmas',
    intent: 'Boom and bust color which scenes fire — a blighted province tells desperate stories, a boom throws festivals.',
    ulTerms: ['Encounter'],
    // Site correction on implementation (THR-725, audit-on-touch): the design session
    // predicted `phaseProsperity.ts` as the producer of this symbol. It is not — the term is
    // implemented in `economicContext.ts` and consumed by the scorer; `phaseProsperity.ts`
    // carries the *seeding* half of the feature, which is the row below plus the
    // `econ_shock_seeded` trace. Recording where the code actually lives, not where it was
    // expected to.
    // Both symbols on purpose: the producer exports `computeEconomicContextBonus`, the
    // consumer binds the result as `economicContextBonus` and carries it onto the scoring
    // trace and the debug breakdown. Greping only the latter finds the consumer and misses
    // the producer, which is what pinned this row LEAKED on the first regeneration.
    mechanism: {
      kind: 'function',
      symbols: ['computeEconomicContextBonus', 'economicContextBonus'],
      module: 'src/engine/economicContext.ts',
    },
    writeSites: ['src/engine/economicContext.ts'],
    readSites: ['src/engine/encounterScoring.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence:
        'THR-725: 120-tick standard run (seed 42, medium, unforced) produced 184 nonzero `economicContextBonus` contributions on `encounter_scoring` traces — e.g. `encounter.bandit_ambush econ=+0.0700 final=0.950` at a bust settlement and `encounter.grand_tournament econ=-0.0006` penalised for the same reason. Values, not just symbols: the term moves finalScore.',
    },
    deferralTicket: 'THR-725',
  },
  {
    id: 'economy-verbs-answered',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'The four granted economic verbs (bless_harvest, blight, open_markets, reveal_vein) get a visible story response — player-loop link 4.',
    // Mechanism correction on implementation (THR-725): the row was seeded greping the verb
    // *ids*, on the assumption the scorer would name them. It deliberately does not — shock
    // detection and scene scoring are cause-agnostic, so battle aftermath and any future
    // cause get the same story response the player's cards do. What actually crosses the
    // boundary is the `prosperity` property: the verbs write it, `economicContext.ts` reads
    // it. Greping the verb ids here would have manufactured a permanent phantom leak.
    mechanism: { kind: 'node-prop', symbols: ['prosperity'] },
    writeSites: ['src/data/unified-action-templates.ts'],
    readSites: ['src/engine/economicContext.ts'],
    verifiedLive: {
      date: '2026-07-23',
      evidence:
        'THR-725: end-to-end in the CLI (seed 42, medium) — applied `loc.blight`\'s -10 prosperity write to Thornhaven at tick 20; tick 21 emitted `econ_shock_seeded` (bust, -10.0) planting `encounter.debt_collection` and `encounter.aid_refugees`; by tick 27 both had matured into live scenes on the seeded agents. The verb now produces story, not just a number.',
    },
    deferralTicket: 'THR-725',
  },
  {
    id: 'economy-provisions-armies',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'War, Armies & Battles',
    intent:
      'An army eats from the towns its faction holds, along the roads and trade routes that reach them. Sever the line — or let bandits settle on it, or let the far end fall into famine — and the host in the field starves without anyone fighting it. This is what makes cutting a supply route an economic act with a military consequence, and gives a Gold/Shadow god a way into a war that a god of Iron would not think to use.',
    ulTerms: ['Stock Tier'],
    // Two values cross this boundary, and both are read on the CONSUMER's side by
    // `resolveSupplyLine` walking the producer's own state — there is no bridge
    // function to name, which is deliberate: a supply line is a *derived path over
    // relationships that already exist*, not a durable edge someone writes.
    //   1. `resourceBalance` — the aggregate a location carries after
    //      `phaseResourceStockTiers`, gating whether a town can host an army at all.
    //   2. `threatened` — the flag set when a `trades_with` edge stops carrying: by
    //      `routeEvents.ts` when banditry materializes on it, and since THR-1308 by
    //      `strategicGraphOps.blockadeRoute` when a motivated warlord shuts a road
    //      deliberately. Either way it multiplies throughput rather than zeroing it,
    //      so a line is STRANGLED instead of cut — and `routeEvents` clears both
    //      after the same horizon, which is what keeps a blockade a counter rather
    //      than an erasure. The second writer is why this bullet names the property's
    //      meaning rather than one phase: a war-system reader must not care which
    //      cause stopped the wagons.
    //      THR-1320 is worth knowing here even though it changes no symbol on this
    //      row: until it landed, the `trades_with` half of this contract was live in
    //      code and dead in every world. A strategically founded route was removed six
    //      ticks after it opened, so `resolveSupplyLine`'s walk found zero route
    //      conduits at tick 150 on seeds 42 and 99 and every supply line ran over
    //      `road` edges alone — and `threatened` on a route could never be read here,
    //      because no route survived to carry it. The row was not wrong; it was
    //      unreachable on one of its two conduits, which no test on either side could
    //      show. Founded routes now stand out a grace window and both conduits are
    //      genuinely exercised.
    // Declaring the consumer's own function names here would pin the row LEAKED
    // forever, for the reason `economy-sustains-essence-sources` records above: the
    // producing phases have no reason to name a war-system reader.
    mechanism: { kind: 'node-prop', symbols: ['resourceBalance', 'threatened'] },
    writeSites: [
      'src/engine/phases/resourceStockTiers.ts',
      'src/engine/phases/routeEvents.ts',
      // THR-1308: the warlord's blockade verb is the second writer of `threatened`.
      'src/engine/strategicGraphOps.ts',
    ],
    readSites: ['src/engine/armySupply.ts'],
    verifiedLive: {
      date: '2026-08-05',
      // (THR-1636 note: routes now outlive tick 36 by standing-town traffic, so this
      // row's route conduit is exercised for the whole run, not only a founder's window.)
      evidence:
        'THR-626: driven end-to-end in a real world, not a fixture. `--seed 42 --map medium`, tick 120: the one live army ("The Civic Guard — Host") resolves `supplyHostId: null` with larder 46/100 and tier `strained`; by tick 132 it is `starving` at 0/100 and the scan trace reads `army-supply scan: 1 armies, 1 cut off, 0 strained, 1 starving, 1 seeded`, planting `army.supply.siege_lifted` because that army is the attacker in an active siege. Browser-confirmed on the served bundle at 1920×1080: `__DEBUG.getArmies()` returns `supplyTier: "starving"`, `supply: 10`, `supplyHost: null`, with cohesion visibly dragged 90% → 47% by the coupled `unsupplied` attrition term. Values and the consequence, not just symbols.',
    },
  },
  {
    id: 'blockade-suspends-lane-traffic',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      'A warlord who blockades a trade lane holds it rather than killing it: while the blockade stands the lane is suspended — no decay, volume sinking toward a trickle — and when the threat lifts it carries again. Without this read a blockade on a standing lane would be invisible to the lane rule (it would keep carrying at full traffic), and without the suspension a blockade would be an erasure the verb itself promises it is not ("suspended, not deleted"). The player reads it as the word "blockaded" on the lane in the hex tooltip.',
    // THR-1636 S1. `blockadeRoute` stamps `blockadedBy` (+ `threatened`) on the
    // `trades_with` edge; `laneTraffic` reads both and classes the lane `suspended`,
    // which `phaseTradeRouteDecay` keeps fresh and never dissolves. `routeEvents`
    // clears `threatened` after ROUTE_THREATENED_CLEAR_TICKS, which is what lifts it.
    // Honest limit: 0 suspended lane-ticks in 300 ticks on seeds 42 and 99 (the A/B
    // census, `readers/upkeep-ab.ts`) — the blockade verb did not land on a lane in
    // those runs, so this row is proven by `phaseTradeRouteDecay.laneTraffic.test.ts`,
    // not yet by a live world.
    mechanism: { kind: 'edge-prop', symbols: ['blockadedBy'] },
    writeSites: ['src/engine/strategicGraphOps.ts'],
    readSites: ['src/engine/tradeRoute.ts'],
  },
  {
    id: 'economy-sustains-essence-sources',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'Essence & Divine Economy',
    intent:
      "A god's power is rooted in the land their people work: the goods of a source's own Sphere nurture or wither its sanctity, so an economy the player neglects quietly costs them essence.",
    ulTerms: ['Stock Tier'],
    // The boundary is the derived `stockTier` on a location's resources bag — NOT the
    // aggregate `resourceBalance`, and NOT prosperity. The bridge deliberately reads the
    // same coarse per-resource tier the Livelihood line reads, so the number the player
    // is shown and the number the divine economy acts on cannot drift apart. Greping
    // `prosperity` here would find the wrong coupling (that is `economy-verbs-answered`).
    // Mechanism is the node-prop, not the bridge's own function names: the boundary is
    // crossed by the value, and the reader (`essenceEconomyBridge.ts`) is on the far side
    // of it. Declaring `computeSanctitySustenance` here pins the row LEAKED forever,
    // because the producing phase has no reason to name the consumer's function — the
    // same trap `economy-verbs-answered` records one row above.
    mechanism: { kind: 'node-prop', symbols: ['stockTier'] },
    writeSites: ['src/engine/phases/resourceStockTiers.ts'],
    readSites: ['src/engine/essenceEconomyBridge.ts'],
    verifiedLive: {
      date: '2026-07-28',
      evidence:
        'THR-618: driven through the served browser bundle — two controlled Spirit shrines, one on surplus pearls and one on scarce, 60 ticks of `recomputeControlledSourceTiers`. The rich valley climbed 0.30 → 0.50 and STOPPED at `ECON_SANCTITY_NURTURE_CEILING`, tier still `dormant` (the land readies a source; only a Sanctify cast flowers it); the poor valley fell 0.30 → 0.00. First tick reported `econNurtured: 1, econWithered: 1` on the aggregate phase counters. Values and the bound, not just symbols.',
    },
  },
  {
    id: 'source-upkeep-debits-primary-pool',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: QUINTESSENCE,
    intent:
      'Holding ground costs something (THR-1747). `phaseEssenceSources` charges `SOURCE_CONTROL_SUSTAIN` per controlled source from the primary sphere via `chargeSourceUpkeep` and writes `upkeepCurrent` onto each source bag; an unpaid source stalls (no upward drift next tick) and is never lapsed. The essence bar\'s income readout (`computeEssenceIncome`) subtracts the same amount so readout and ledger agree, and the Covenants block (`selectCovenantRows`) lists each source with its upkeep in words ("Unpaid. It will not grow until you can keep it."). Before this the constant was declared with no consumer.',
    ulTerms: ['Essence', 'Sphere'],
    mechanism: { kind: 'node-prop', symbols: ['upkeepCurrent', 'SOURCE_CONTROL_SUSTAIN'] },
    writeSites: ['src/engine/essenceSources.ts'],
    readSites: ['src/components/Game/ascendant-bar/selectors.ts', 'src/engine/essenceIncome.ts'],
  },
  {
    id: 'sphere-points-split-essence-income',
    producerSystem: WORLDGEN,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'The god is what it poured itself into (THR-1749). Remembrance writes the bought sphere vector onto the ascendant node as `spherePoints` (`createAscendant`, with `sphereAlignment` re-derived as the two largest buys); the essence ledger and the essence bar read it through `getSpherePoints` and split income with the one shared `distributeBySpherePoints` (every sphere keeps `UNBOUGHT_SPHERE_INCOME_SHARE`, the rest follows the points), so ledger and readout cannot disagree.',
    ulTerms: ['Essence', 'Sphere'],
    mechanism: { kind: 'node-prop', symbols: ['spherePoints', 'distributeBySpherePoints'] },
    writeSites: ['src/engine/ascendant.ts'],
    readSites: ['src/engine/influence.ts', 'src/engine/essenceIncome.ts'],
  },
  {
    id: 'dominion-band-prices-god-casts',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'Home turf is cheaper and surer (THR-1748). A god card is priced and rolled on its target\'s Dominion band — `dominionOf` over the target\'s sphere scores against the god\'s bought points. The preview (`getTargetActionSlots`) and the charge (`preparePlayerCast`, through `dominionScaledEssenceCost`) read the same band so the price shown is the price paid; the resolver\'s `sphereFactor` reads it for a player cast only, and the card forecast reads the same factor. Both read the band since THR-1750 turned `DOMINION_PRICES_LIVE` on with the card chip.',
    ulTerms: ['Dominion', 'Dominion Band', 'Sphere'],
    mechanism: { kind: 'function', symbols: ['castTargetBand', 'dominionScaledEssenceCost', 'dominionSphereFactor'] },
    writeSites: ['src/engine/dominion.ts'],
    readSites: ['src/engine/targetActions.ts', 'src/engine/playerCastDispatch.ts', 'src/engine/unifiedActionResolution.ts'],
  },
  {
    id: 'dominion-band-projected-to-hex-map',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'The player sees their turf and its edge (THR-1750). Hexes are not nodes, so `dominionProjection.ts` lends each land hex the band of the nearest top-level place within `DOMINION_HEX_FILL_RADIUS` (the terrain read past it) — a runtime cache owned by `ensureDominionProjection`, never stored on a tile. `dominionLensVM` feeds the HexMapV2 lens (dim, Sovereign glow, gold frontier) behind the key-1 switch; the band-drop badge reads the ledger `phaseDominion` writes.',
    ulTerms: ['Dominion', 'Dominion Band'],
    mechanism: { kind: 'function', symbols: ['buildDominionHexProjection', 'frontierEdges', 'ensureDominionProjection', 'dominionLensVM'] },
    writeSites: ['src/engine/dominionProjection.ts', 'src/engine/simulationRuntime.ts'],
    readSites: ['src/components/Game/GameView.tsx', 'src/components/HexMapV2/HexMapV2.tsx'],
  },
  {
    id: 'thread-destination-on-threads-lens',
    producerSystem: 'Movement & Colocation',
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'The player sees where each of their people is going (THR-1878 Lenses I, plan D4). `phaseMovement` writes `movementState.destinationId` on a moving mortal; the Threads lens (`views/lenses/threadsLens.ts`, read through `hexLensViewSelector`) lights each threaded mortal at court the_first / retinue / watched, resolves the destination to its place-tier Location (`resolveToParentLocation`) and draws a dashed arrow to that hex in the court colour, with a hover line naming the place. Nothing is drawn on an unexplored hex (the seen floor hex rule, `views/knowledge.ts`). The Dominion hover line gains its pressure clause on the same pass (`dominion-band-projected-to-hex-map`, extended).',
    ulTerms: ['The First'],
    mechanism: { kind: 'node-prop', symbols: ['destinationId'] },
    writeSites: ['src/engine/phaseMovement.ts'],
    readSites: ['src/engine/views/lenses/threadsLens.ts'],
  },
  {
    id: 'knowledge-floor-gates-find',
    producerSystem: 'Intelligence, Knowledge & Familiarity',
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'Find names only what the god has seen (THR-1915, THR-1822 § D5/D10, Inspector plan § D11). The fog `visibilityMap`, `familiarityMap` and the god\'s `thread` / `avatar_of` edges feed the seen floor (`createSeenFloor`, `views/knowledge.ts`): a place on a visible or remembered hex, a Place inside one unless hidden, a person known to `recognised` or threaded or in sight now, a power with a nameable member or held place, an army in sight, an artifact the god\'s people hold or one at a nameable place. `buildFindIndex` (`views/find.ts`, `getView(\'findIndex\')`) lists nothing else, so a query that matches only unseen names returns the same result as nonsense — "Nothing you know of by that name." A UI read only: no state is written.',
    ulTerms: ['The First'],
    mechanism: { kind: 'function', symbols: ['createSeenFloor', 'buildFindIndex', 'matchFind'] },
    writeSites: ['src/engine/views/knowledge.ts'],
    readSites: ['src/engine/views/find.ts', 'src/components/Game/find/FindBox.tsx'],
  },
  {
    id: 'local-omen-on-trouble-lens',
    producerSystem: 'Omens & Atmospheric Pressure',
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'A local omen is on the map (THR-1898 Lenses II, plan D4). Encounter aftermath and the omen agenda write `state.emittedOmens`; the Trouble lens (`views/lenses/troubleLens.ts`) lights every explored hex inside a `scope.kind: \'local\'` omen\'s reach (`radius`, default `TROUBLE_OMEN_DEFAULT_RADIUS`) until `expiresTick`, draws a dotted ring round the reach with a badge at its centre, and says "An omen of {sphere} hangs over this land." — the omen\'s first player-facing read; before this only agent decision bias read it.',
    ulTerms: [],
    mechanism: { kind: 'state-field', symbols: ['emittedOmens'] },
    writeSites: ['src/engine/encounterAftermath.ts', 'src/engine/phaseOmenAgenda.ts'],
    readSites: ['src/engine/views/lenses/troubleLens.ts'],
  },
  {
    id: 'unrest-on-trouble-lens',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'Unrest the player can raise shows where it is (THR-1898 Lenses II, plan D4, PC-6). `phaseUnrest` writes per-Location `unrest` (raised by Incite Unrest, doom cards and scarcity arcs) and `phaseLocationTraits` mints the Lawless condition from it; the Trouble lens lights a hex when a Location on it carries Lawless ("Unrest: Ferris is lawless.") or when its mood bucket — `deriveMoodBucket`, the average the hex survey reads — is agitated or worse, so the lens never disagrees with the chip or the survey. The conflict pulse (`computeLocationPulse`, tense/volatile) lights the same lens as Strife; rival schemes and drains (`buildRivalInfluenceMarkers`, consumer moved here from the retired `RivalInfluenceMesh`) name the rival.',
    ulTerms: [],
    mechanism: { kind: 'node-prop', symbols: ['unrest'] },
    writeSites: ['src/engine/phaseUnrest.ts', 'src/engine/phaseLocationTraits.ts'],
    readSites: ['src/engine/views/lenses/troubleLens.ts'],
  },
  {
    id: 'prosperity-on-trade-lens',
    producerSystem: 'Mortal Economy & Prosperity',
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'Trade roads and what they carry are a lens, not plain-map clutter (THR-1898 Lenses II, plan D4). The route producers write `trades_with` edges (volume, manifest, threatened); the Trade lens (`views/lenses/tradeLens.ts`) lights every explored hex on the cube line between a known route\'s ends (`hexLine`), draws the road in caravan gold or threat red with a mid-road badge, and tells the road words that left the plain hex tooltip, then each end\'s prosperity tier (`getProsperityTier`, `phaseProsperity`) and scarce goods (`stockTier`) as words, never a number.',
    ulTerms: [],
    mechanism: { kind: 'node-prop', symbols: ['prosperity', 'stockTier'] },
    writeSites: ['src/engine/phaseProsperity.ts', 'src/engine/phases/resourceStockTiers.ts'],
    readSites: ['src/engine/views/lenses/tradeLens.ts'],
  },
  {
    id: 'explored-hexes-frame-opening-view',
    producerSystem: 'Intelligence, Knowledge & Familiarity',
    consumerSystem: WORLDGEN,
    intent:
      'The run opens on the First with all the land the god knows in view (THR-1900, plan THR-1878 D8). The fog `visibilityMap` is read for every hex not `unexplored`; `fitKnownLand` fits their bounds, and `computeOpeningView` clamps that zoom to [6, 10] and centres on the First (else the seat, else the known land) — ZOOM-05\'s k-15 close-up retired. The "Show known land" button and key `F` read the same fit. Fog off falls back to the whole-grid fit.',
    ulTerms: ['The First'],
    mechanism: { kind: 'function', symbols: ['fitKnownLand', 'computeOpeningView'] },
    writeSites: ['src/components/HexMapV2/camera/cameraFraming.ts'],
    readSites: ['src/components/HexMapV2/camera/mapCamera.ts'],
  },
  {
    id: 'explored-hexes-draw-minimap',
    producerSystem: 'Intelligence, Knowledge & Familiarity',
    consumerSystem: WORLDGEN,
    intent:
      'The minimap draws what the god knows (THR-1901, plan THR-1878 D10). `buildMinimapVM` reads the fog `visibilityMap` with the same rule as `fitKnownLand`: a hex not `unexplored` is drawn in its terrain family’s tone (`MINIMAP_TERRAIN_FAMILY`), every other in-grid hex in the map’s uncharted tone. Fog off counts every hex as known. A UI read only: no state is written.',
    ulTerms: ['The First'],
    mechanism: { kind: 'function', symbols: ['buildMinimapVM', 'mapMinimapSelector'] },
    writeSites: ['src/engine/views/map/minimap.ts'],
    readSites: ['src/components/Game/map/GameMap.tsx', 'src/components/HexMapV2/chrome/Minimap.tsx'],
  },
  {
    id: 'dominion-band-on-card-and-cast-bar',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      '"Cheaper here" is visible before the spend (THR-1750). `getTargetActionSlots` carries the par (Foreign) price as `WheelSlot.dominionParCost` beside the band-priced `essenceCost`; `dominionChipFields` turns it into the card chip with ghost or red pips (never on Foreign ground or a free card), and the ActionDrawer cast bar words the band\'s price and odds.',
    ulTerms: ['Dominion', 'Dominion Band', 'Essence'],
    // The slot field is the seam; `dominionChipFields` (card) and `castBarDominionClause`
    // (cast bar, reads `dominionBand`) are its two readers.
    mechanism: { kind: 'property', symbols: ['dominionParCost'] },
    writeSites: ['src/engine/targetActions.ts'],
    readSites: ['src/components/Game/actionCardModel.ts'],
  },
  {
    id: 'dominion-band-on-sheets',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'Every sheet says the band in a word (THR-1750). `dominionSheetVM` reads `dominionOf` (and `isTended` for the place tend line); the Inspector pages show it as the Dominion row (`pageResolvers.ts`) and the header standing (`subjectPage.ts`) — the sheets and their `DominionBox` retired in THR-1912. Components never read the match number.',
    ulTerms: ['Dominion', 'Dominion Band'],
    mechanism: { kind: 'function', symbols: ['dominionSheetVM', 'dominionTendLine'] },
    writeSites: ['src/engine/dominionViewModels.ts'],
    readSites: ['src/engine/views/subjects/pageResolvers.ts', 'src/engine/views/subjects/subjectPage.ts'],
  },
  {
    id: 'dominion-band-scales-thread-yield-and-source-income',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'Threads and sources pay by turf (THR-1748). `computeThreadYield` pays each thread `ESSENCE_PER_THREAD_BY_TIER` × its mortal\'s band multiplier, read by the ledger (`computeEssenceGeneration`) and the essence bar (`computeEssenceIncome`) alike; `sourceIncomeMultiplier` scales each typed source by its host\'s band before diminishing returns (a Hostile host pays nothing).',
    ulTerms: ['Dominion', 'Dominion Band', 'Essence'],
    mechanism: { kind: 'function', symbols: ['computeThreadYield', 'sourceIncomeMultiplier'] },
    writeSites: ['src/engine/dominion.ts'],
    readSites: ['src/engine/influence.ts', 'src/engine/essenceIncome.ts', 'src/engine/essenceSources.ts'],
  },
  {
    id: 'sphere-points-read-by-dominion',
    producerSystem: WORLDGEN,
    consumerSystem: QUINTESSENCE,
    intent:
      'The god\'s bought spheres decide what its ground is (THR-1748, THR-1749\'s "future" row). The Dominion read takes the bought vector through `getSpherePoints` and the power baseline `dominionPowerBaseline` recorded at world init, so power reads 1.0 at start for every buy.',
    ulTerms: ['Dominion', 'Sphere'],
    mechanism: { kind: 'node-prop', symbols: ['dominionPowerBaseline'] },
    writeSites: ['src/engine/gameInit.ts'],
    readSites: ['src/engine/dominion.ts'],
  },
  {
    id: 'essence-earned-attunes-god-spheres',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: QUINTESSENCE,
    intent:
      'Drawing essence through a bought sphere grows the god in it (THR-1748, THR-1765). Each `DOMINION_ATTUNEMENT_MARKS` mark crossed by the run-long essence-earned counter pushes progress into the god\'s own score through the pressure path (source `attunement`), resolved by `phaseSpherePressure`; the god\'s power on the Dominion read follows, capped at 2.0. THR-1811\'s rungs read `getAttunementMarksCrossed`.',
    ulTerms: ['Dominion', 'Sphere', 'Essence'],
    // The push crosses the pressure path (no shared symbol); the god's score it grows is
    // read back by the power factor, so the producer names the reader it feeds.
    mechanism: { kind: 'function', symbols: ['ATTUNEMENT_SPHERE_PROGRESS', 'dominionPowerRaw'] },
    writeSites: ['src/engine/essenceEarned.ts'],
    readSites: ['src/engine/dominion.ts'],
  },
  {
    id: 'rival-presses-god-turf',
    producerSystem: 'Rival Gods & Schemes',
    consumerSystem: QUINTESSENCE,
    intent:
      'The opposing dominion pushes back (THR-1748, THR-1763). Rivals take their primary sphere from the opposites of the god\'s buy (`opposingSpheresOfBuy`); the probe lands on one of the god\'s Touched-or-better places (untended drawn 3 : 1), throttled to one landing a day per `DOMINION_RAID_PLACES_PER_DAILY_BURST` such places, and schemes prefer the same turf. Before this the probe aimed at the rival\'s own id, which is not a node, so it never landed. A tended place absorbs one burst in `phaseSpherePressure` (`absorbTendedRaid`).',
    ulTerms: ['Opposing Dominion', 'Dominion'],
    mechanism: { kind: 'function', symbols: ['raidAllowanceLeft', 'recordRaidLanding', 'absorbTendedRaid'] },
    writeSites: ['src/engine/phaseDominion.ts', 'src/engine/phaseSpherePressure.ts'],
    readSites: ['src/engine/orchestrator.ts'],
  },
  {
    id: 'control-effects-tend-god-turf',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: QUINTESSENCE,
    intent:
      'Holding a place grows it (THR-1748, THR-1762). `phaseDominion` turns an active Claim Dominion, the seat and every threaded mortal (tier ≥ 1, one tier higher with a bestowed gift) into small pushes of the god\'s bought vector at the place they hold or stand in, and relaxes every untended place toward its seeded scores (neglect). Other sustained holds keep pushing their upkeep sphere, at `CONTROL_PRESSURE_PER_TICK` (now 0.03).',
    ulTerms: ['Dominion'],
    mechanism: { kind: 'function', symbols: ['buildTendingIndex', 'phaseDominion'] },
    writeSites: ['src/engine/dominion.ts', 'src/engine/phaseDominion.ts'],
    readSites: ['src/engine/orchestrator.ts', 'src/engine/phaseSpherePressure.ts'],
  },
  // THR-2209 (plan 2026-11-13-thr-2202 slice 3): Rebuke — a god card on a place a rival
  // just pressed tends it, pushes the god's primary back, and raises the rival's temper.
  {
    id: 'rebuke-tends-rival-pressed-place',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: 'Rival Gods & Schemes',
    intent:
      'A god answers a rival on the place it just pressed. The card is offered only on a place whose latest unabsorbed rival landing is inside RIVAL_REBUKE_WINDOW_DAYS (`rebukablePlaceIds` over `RivalState.lastPressed`). A landed cast writes `GameState.rebukedPlaces[place]`, which `buildTendingIndex` reads as the fifth TendedBy (`rebuke`) until it lapses, so the next rival landing there is absorbed exactly as any tending absorbs it; a clean landing also pushes RIVAL_REBUKE_PUSH of the god\x27s primary sphere at the place (causedBy the god), and any landing raises that rival\x27s temper by RIVAL_REBUKE_TEMPER_RISE with the cause `rebuked`, which the Rival gods panel says.',
    ulTerms: ['Dominion', 'Opposing Dominion'],
    mechanism: { kind: 'function', symbols: ['resolveRebuke', 'rebukablePlaceIds', 'rebukeTendingOf', 'raiseRivalHostility'], module: 'src/engine/rivalRebuke.ts' },
    writeSites: ['src/engine/rivalRebuke.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/dominion.ts', 'src/engine/phaseSpherePressure.ts', 'src/engine/orchestrator.ts', 'src/engine/views/subjects/actOn.ts', 'src/engine/views/rivalEntry.ts'],
    verifiedLive: {
      date: '2026-11-14',
      evidence: 'THR-2209. rivalRebuke.thr2209.test.ts: a probe lands on untended t0 (lastPressed, not absorbed) → rebukablePlaceIds = {t0}; resolveRebuke on a clean landing writes rebukedPlaces.t0 = tick + 4 days, pushes 4 mind at t0 causedBy the god, raises the rival 0.30 → 0.38 with cause rebuked (panel: "You rebuked it at Town 0."), traces rival.rebuked; the next probe that draws t0 reads tendedBy [rebuke], is absorbed (dominion.raid absorbed: true), toasts "…but your rebuke held it.", and records lastPressed absorbed, so t0 is no longer rebukable. getTargetActionSlots offers the card only on a place in the rebuke set.',
    },
  },
  // THR-2255 (plan 2026-11-19-thr-2247 slice 1): the Doom feeds at a place — tended
  // ground starves it, and Rebuke answers it where it fed.
  {
    id: 'doom-feeds-at-a-place',
    producerSystem: ENCOUNTERS,
    consumerSystem: DOOM,
    intent:
      'A failure\x27s `doom_micro_tick` reads the dominion tending index at the failure\x27s top-level place (`placeOf` + `buildTendingIndex` / `isTended`): tended ground absorbs DOOM_FEED_ABSORB_SHARE of the push (trace `doom.feed_absorbed`, the complication\x27s `heldProse` line); untended ground pushes as before and writes `GameState.doomFeedings[place]` (trace `doom.fed`). Rebuke\x27s target filter (`rebukablePlaceIds`) adds every untended place with a feeding inside DOOM_REBUKE_WINDOW_DAYS; a landed doom Rebuke (`resolveRebuke`, rival target wins ties) tends it through `rebukedPlaces`, sets `doomFeedings[place].heldUntil`, raises no temper and traces `rival.rebuked` with targetKind doom. From Doom stage DOOM_FEED_ALERT_FROM_STAGE, `phaseDoom` raises one non-pausing `doom_feeding` alert a day while the god holds and can pay for Rebuke at such a place (`doomFeedAlertTick`).',
    ulTerms: ['Doom Clock', 'Dominion'],
    mechanism: { kind: 'function', symbols: ['recordDoomFeeding', 'doomRebukablePlaceIds', 'rebukeAnswerFor', 'doomFeedAlert'], module: 'src/engine/doomFeedings.ts' },
    writeSites: ['src/engine/complicationEffects.ts', 'src/engine/unifiedActionResolution.ts', 'src/engine/phaseDoom.ts'],
    // THR-2256: the Doom panel / Doom bar / place page view model reads the record too.
    readSites: ['src/engine/rivalRebuke.ts', 'src/engine/phaseDoom.ts', 'src/engine/views/subjects/actOn.ts', 'src/engine/views/doomFeedings.ts'],
    verifiedLive: {
      date: '2026-11-20',
      evidence: 'THR-2255. doomFeedings.thr2255.test.ts: a 0.3 doom_micro_tick at the seated t0 leaves the clock at 100 and traces doom.feed_absorbed tendedBy [seat]; at untended t1 it pushes to 100.3 and records doomFeedings.t1; t1 is rebukable at fedAt and fedAt + 3 days, not one tick later; a clean doom Rebuke writes rebukedPlaces.t1, heldUntil, pushes 4 mind, raises no temper (rivalId null, targetKind doom); a place both pressed and fed answers the rival; doomFeedAlert fires only at stage 5 with Rebuke held and affordable, once a day. The agency census answer arm reports doomPushAbsorbed > 0 on seeds 42, 7 and 99.',
    },
  },
  {
    id: 'world-events-mint-ambitions',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: AMBITIONS,
    intent: 'World events write themselves into mortal desire — a sacked town mints avengers and refugees.',
    ulTerms: ['AxiologicalProfile'],
    mechanism: { kind: 'function', symbols: ['AMBITION_MINTING_RULES', 'mintAmbitionsFromEvents'] },
    // Read-site correction on implementation (THR-726): the row was seeded pointing at
    // `ambitionSelection.ts` on the assumption the funnel would name the minting symbols.
    // It does not — the pass calls the generic `selectAmbitions`; the symbols that cross
    // the boundary are the rules TABLE (`AMBITION_MINTING_RULES`, defined in the data
    // module and read by the tick) and the minting function (`mintAmbitionsFromEvents`,
    // defined + run in `ambitionTick.ts`). Greping ambitionSelection.ts would have
    // manufactured a permanent phantom leak.
    writeSites: ['src/engine/ambitionTick.ts'],
    // THR-2284: the edge this lane writes now carries `heat` on every soft event-born
    // want; the cooling pass (`wantEndings.ts` `coolWant`) and the sheet's heat word
    // (`agentDetail.ts`) read it as an edge property, not through these symbols.
    readSites: ['src/data/ambition-minting-rules.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'THR-726: CLI (seed 42, medium) — advanced to tick 75; `ambition_minted` aggregate trace fired (mintedCount>0, byEventClass populated), and inspected minted `pursues` edges carry `mintedByEventId` + a themed template drawn through `selectAmbitions`. Events write desire, capped at MINT_MAX_PER_EVENT per event.',
    },
  },
  {
    id: 'minted-ambition-provenance',
    producerSystem: AMBITIONS,
    consumerSystem: 'Omens & Atmospheric Pressure',
    intent: 'Motive receipts name the origin of a minted want — "she seeks vengeance for the blighted fields."',
    mechanism: { kind: 'edge-prop', symbols: ['mintedByEventId'] },
    writeSites: ['src/engine/ambitionTick.ts'],
    readSites: ['src/engine/foreshadowing/motiveReceipt.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'THR-726: `ambitionTick.ts` writes `mintedByEventId`/`mintedByLabel` on the minted `pursues` edge; `motiveReceipt.ts` `resolveMintedAmbitionProvenance` reads them and overrides the ambition contribution\'s provenance detail so the receipt names the origin event.',
    },
  },

  // ── The reactive loop reaches the player (THR-1298 slice 7) ────────────────
  {
    id: 'grievance-reaches-the-mortal-sheet',
    producerSystem: AMBITIONS,
    consumerSystem: NARRATIVE,
    intent:
      'A vendetta says on the character sheet whose it is and how hot it burns — "burning · against Oswen, after the razing of Thornhall" — so a drive the world minted from a harm is legible as such rather than as an ordinary want.',
    ulTerms: ['Ambition'],
    // Extends `minted-ambition-provenance` rather than adding a channel: the same
    // `pursues` edge, the same provenance keys, a second consumer. The grievance block
    // lives on the *edge* because the ambition node is shared per templateId — two
    // agents avenging two different harms pursue one node, and only the edge knows
    // whose harm it was.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['grievance', 'culpritAgentId', 'heat', 'heatWord'],
      module: 'src/engine/agentDetail.ts',
    },
    writeSites: ['src/engine/ambitionTick.ts', 'src/engine/grievance/grievanceLifecycle.ts'],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-02',
      evidence:
        'Constructed proof against the real pipeline (seed 42, medium): `createUndertakingOutcomeNode` wrote evt_und_proof_60 (property_destroyed, culprit ind_0 "Oswen", victim agent_mc_cmdr_1), the tick-75 mint pass wrote the `pursues` edge {grievance:true, culpritAgentId:"ind_0", harmMagnitude:0.8, heat:0.8, mintedByLabel:"the razing of Wilderness (13, 6) — Oswen\'s work"}, and `getAgentInfoCard` rendered it as `Seek Revenge -> burning · against Oswen, after the razing of Wilderness (13, 6) — Oswen\'s work`. Locked by src/engine/__tests__/agentDetail-grievance.test.ts and src/components/Game/__tests__/grievance-surfaces.test.tsx, each guard falsified by a reverted mutation.',
    },
  },
  {
    id: 'agent-grudge-reaches-the-mortal-sheet',
    producerSystem: AMBITIONS,
    consumerSystem: NARRATIVE,
    intent:
      'Blood between two people is standing relationship colour on the character sheet — "There is blood between them and Oswen — an old wrong that never quite closed."',
    ulTerms: ['Agent'],
    // The agent-scale sibling of `group-grudge-reaches-the-mortal-sheet`, which reads the
    // same edge type at *company* scale. Two contracts rather than one because they have
    // different consumers (BondsTab vs OverviewTab) and different membership: this one
    // deliberately excludes collective actors, which is the whole of that one's subject.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['hostile_to', 'grudges', 'causeClause'],
      module: 'src/engine/agentDetail.ts',
    },
    writeSites: [
      'src/engine/grievance/grudgeEdge.ts',
      'src/engine/groups/bandOpposition.ts',
      'src/engine/mentorshipOutcomes.ts',
    ],
    readSites: [
      'src/engine/agentDetail.ts',
      // THR-1992: the person page's Blood row (Bonds) — BondsTab's line, restored.
      'src/engine/views/subjects/personRows.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-02',
      evidence:
        'Constructed proof (seed 42, medium): `writeGrudge(second, ind_0, cause "grievance_cooled")` — the cooling path\'s own writer — surfaced through `getAgentGrudges` as "There is blood between them and Oswen — an old wrong that never quite closed." The reader crosses the documented three-key provenance divergence (`cause`/`reason`/`basis`) and excludes collective actors, both pinned by src/engine/__tests__/agentDetail-grievance.test.ts; the rendered Blood section and its absence arm are pinned by src/components/Game/__tests__/grievance-surfaces.test.tsx.',
    },
  },

  // ── Divine Receipt — player action resolution feedback (THR-727) ───────────
  {
    id: 'player-action-aftermath-read',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'The aftermath a player action already produces finally reaches the player — the receipt phase reads the summary that was built and discarded for player casts. THR-1002 extended the read to the toast tier: the first sentence of that overview is now the toast message, where the toast previously discarded it and said `Your <internal template name> <band>.` — the payload check this row recorded as unverified, on ~93% of casts.',
    ulTerms: ['Aftermath'],
    mechanism: { kind: 'function', symbols: ['processPlayerReceipts', 'aftermathSummary', 'receiptToastSentence'], module: 'src/engine/playerReceipts.ts' },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/playerReceipts.ts', 'src/data/receipt-content.ts'],
  },
  {
    id: 'nudge-writes-reach-aftermath',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A card the god played and paid for answers in the ending (THR-2147, plan THR-2146 E3). `dispatchNudgeCommitments` applies each committed card\'s grants as its own reaction, probes the mortal before and after, and returns one `NudgeWriteRecord` per grant that changed something (a condition ended, an item left, an ambition woken, an urge or omen planted, a favour owed, a spell taught). `autonomous_aftermath` stores them on `UnifiedAction.nudgeWrites`; `buildNudgeWriteChanges` turns each into an ordinary Aftermath chip, merged beside the fight\'s and the cast\'s (the `stepCasts.writes` precedent). A removal that found nothing records nothing (Law 56), and `hidden_mark` never records — the Long Game is hidden by design.',
    ulTerms: ['Aftermath', 'Nudge'],
    mechanism: { kind: 'node-prop', symbols: ['nudgeWrites', 'buildNudgeWriteChanges'], module: 'src/engine/views/stage/buildNudgeWriteChanges.ts' },
    writeSites: ['src/engine/encounters/nudgeDispatch.ts', 'src/engine/phases/phaseAutonomousAftermath.ts'],
    readSites: ['src/engine/views/stage/buildUnifiedEncounterStageModel.ts', 'src/engine/views/stage/buildNudgeWriteChanges.ts'],
  },
  {
    id: 'cast-target-changes-reach-receipt',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'The receipt names who a cast changed and how (THR-1606, extends `player-action-aftermath-read`). The step resolver snapshots a player cast\'s *target* before and after its ops (`snapshotCastTarget` / `snapshotTargetChanges`) and records each real write — a new divine influence, a trait placed or lifted — as an aftermath change carrying `subjectId`. The receipt leads with the first such change when its overview never names the target, keeps it on the toast tier with a chip, and declares the target as the event\'s world reference so the toast opens the mortal (Law 1). No change is produced for a write that did not happen (Law 56).',
    ulTerms: ['Aftermath'],
    mechanism: { kind: 'function', symbols: ['snapshotCastTarget', 'snapshotTargetChanges', 'targetSideChanges', 'subjectId'], module: 'src/engine/castTargetChanges.ts' },
    writeSites: ['src/engine/unifiedActionResolution.ts', 'src/engine/castTargetChanges.ts'],
    readSites: ['src/engine/playerReceipts.ts', 'src/engine/notificationRouter.ts', 'src/debug-bridge.ts'],
  },
  {
    id: 'economy-receipt-from-cast-snapshot',
    producerSystem: ECONOMY,
    consumerSystem: NARRATIVE,
    intent:
      'Every economic card says what it changed (THR-1968, god\'s stake S2; extends `cast-target-changes-reach-receipt`). The cast snapshot gains an economy part (`snapshotCastEconomy`): a settlement\'s prosperity word, the unrest chip it wears, each staple\'s stock tier and the `trades_with` lanes touching it, or a mortal\'s Means band. `diffCastEconomy` turns each real move into one `economy` aftermath change with `subjectId` and `crossed` — a crossed band names the new word, a move inside a band only the direction — in the words of `economy-receipt-content.ts` (Means keeps mortal wealth\'s `meansChangeSentence`, one kind). `decidePresentation` opens the receipt dialog on a crossed target-side `economy` change; otherwise the row rides the toast. The prosperity word is `getProsperityTier`\'s, the same the Fortunes row prints, so the two cannot disagree.',
    ulTerms: ['Aftermath', 'Prosperity'],
    mechanism: { kind: 'function', symbols: ['snapshotCastEconomy', 'diffCastEconomy', 'isCrossedTargetEconomyChange', 'ECONOMY_RECEIPT_LINES'], module: 'src/engine/castEconomyReceipt.ts' },
    writeSites: ['src/engine/castTargetChanges.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/playerReceipts.ts', 'src/components/Game/DivineReceiptModal.tsx'],
  },
  {
    id: 'player-cast-lands-in-target-story',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'The mortal\'s story remembers your hand (THR-1606). A resolved player cast whose capture found a target-side change files a notable digest entry under the target\'s id carrying `castLine` (`castDigestEntry`); `composeThreadStory` tells that line verbatim, and one such beat is enough to tell a story, so the Story So Far on the thread detail says "Your hand reached into their sleep…". Before this, player casts were never digested at all.',
    ulTerms: ['Aftermath'],
    mechanism: { kind: 'node-prop', symbols: ['digestBuffer', 'castLine', 'castDigestEntry', 'composeThreadStory'] },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/threadDigest.ts', 'src/engine/views/subjects/personRows.ts', 'src/debug-bridge.ts'],
  },
  {
    id: 'active-influences-render-on-sheet',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: NARRATIVE,
    intent:
      'What your hand is doing to a mortal is visible on them (THR-1606). `buildAgentInfoCard` turns each live `divineInfluences` entry into a `card.activeEffects` chip with its sheet noun (Dreaming / Compelled) and a hover sentence naming the pole and the `durationLabel`; the person page\'s "Under your hand" row (`personRows.ts`) renders them — `ActiveEffectChips`, which drew them on the thread detail and the profile sheet, retired with those surfaces in THR-1912.',
    ulTerms: ['AxiologicalProfile'],
    mechanism: { kind: 'node-prop', symbols: ['divineInfluences', 'activeEffects'] },
    writeSites: ['src/engine/graphOpExecutor.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/views/subjects/personRows.ts'],
  },
  {
    id: 'essence-spend-moves-the-bar',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A spend visibly moves the pool it drew from (THR-1607, Law 47). `commitPlayerCast` deducts a cast\'s price from `GameState.essencePool[sphere]`; `selectEssenceRows` reads the pool in a fixed order (identity spheres, then canonical — never by level, so a spend never reorders the list) and `EssenceBlock` draws each row against `ESSENCE_BAR_CEILING` (the starting pool) with its whole-number balance and a delta-cluster flash after a spend. Before this the bar filled against `/10` while pools start at fifty, so no spend ever moved it.',
    mechanism: { kind: 'node-prop', symbols: ['essencePool', 'selectEssenceRows'] },
    writeSites: ['src/engine/playerCastDispatch.ts'],
    readSites: ['src/components/Game/ascendant-bar/selectors.ts', 'src/components/Game/ascendant-bar/AscendantBar.tsx', 'src/engine/views/godRail.ts'],
  },
  {
    id: 'essence-movement-explains-the-bar',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: QUINTESSENCE,
    intent:
      'An essence row says why it moved (THR-1713). Every phase\'s pool diff is filed by cause (`income`, `upkeep`, `places`, …) at the same phase-merge seam as `essenceEarnedBySphere`, and every out-of-tick spend (a played hand, an authored choice, a cast, a boost or peek, a premonition whisper or compulsion, a delve-abort refund) files itself through `withEssenceSpend` / `recordEssenceMovement` in the same state update that writes the pool. `selectEssenceRows` reads the record into a real trend arrow and the row\'s hover ("Ebbing. Drawn by your threads\' upkeep.") — words, never rates (Law 13). Before this the arrow was a hard-coded placeholder and nothing recorded a cause.',
    ulTerms: ['Essence', 'Sphere'],
    mechanism: {
      kind: 'state-field',
      symbols: ['essenceMovement'],
      module: 'src/engine/essenceMovement.ts',
    },
    // The write is `applyEssenceMovement` (both phase funnels: `runInlinePhase`
    // and `runRegisteredPhases`) and `withEssenceSpend` (the spend sites). Both
    // live in the module, so the module is the one write site; the funnels and
    // spend sites are call sites, as for `essence-earned-unlocks-attunement-cards`.
    writeSites: ['src/engine/essenceMovement.ts'],
    readSites: ['src/components/Game/ascendant-bar/selectors.ts', 'src/debug-bridge.ts'],
    verifiedLive: {
      date: '2026-10-06',
      evidence:
        'Playwright at 1920×1080 on ?view=game&seeded&size=medium after __DEBUG.tick(150): __DEBUG.getEssenceMovement() gave mind income +57.75 / upkeep −95 (net −37.25) and every other held sphere a positive net; each row\'s data-trend matched the sign (mind ebbing, the rest rising), and hovering the Mind bar showed "Ebbing. Fed by the cosmos\'s flow. Drawn by your threads\' upkeep." Headless CLI seed 42 medium, 150 ticks: the one unmapped mover was delve_emergence, now filed as ruins.',
    },
  },
  {
    id: 'cast-influence-shifts-target-values',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: ENCOUNTERS,
    intent:
      'A god\'s dream, compulsion or inspiration changes what the mortal chooses (THR-1651; Inspire THR-2088; Kindle a Spark THR-2086). `divine.dream`, `divine.persuade`, `divine.inspire` and `divine.kindle_spark` carry a `valueDriftRule` the `apply_influence` executor resolves against the caster\'s primary reach and the target\'s lean (`resolveCastValueDrift`), writing one signed `valueDrifts` entry on the target\'s `divineInfluences`. `buildValueOverlay` folds it into the agent re-score (`agentSelection`, `encounterScoring.resolveProfile`) and the motive receipt\'s divine term; the receipt phase re-resolves the same rule to name the pole. Before this, both verbs wrote an entry with no drift and changed nothing.',
    ulTerms: ['AxiologicalProfile', 'ValuePair'],
    mechanism: { kind: 'node-prop', symbols: ['divineInfluences', 'valueDrifts', 'valueDriftRule', 'resolveCastValueDrift'] },
    writeSites: ['src/engine/graphOpExecutor.ts', 'src/data/unified-action-templates.ts'],
    readSites: [
      'src/engine/interventionEffects.ts',
      'src/engine/agentSelection.ts',
      'src/engine/encounterScoring.ts',
      'src/engine/playerReceipts.ts',
      'src/debug-bridge.ts',
    ],
  },
  {
    id: 'gods-will-premonition-steers-next-decision',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: ENCOUNTERS,
    intent:
      'What the god pays for in God\'s Will changes what the mortal does next, and the player is told how it went (THR-1781). A whisper\'s `whisper_*` influence is read by `applyWhisperPull` into `whisperPull` on the live board; a compulsion is held on the mortal (`compulsionTargetTemplateId` / `compulsionTargetLocationId`) until its next full decision, where `resolveCompulsion` takes it or lapses it with a reason, and a `divine_premonition` toast event reports the ending. Before, whispers were written and never read, and a compulsion lapsed three ticks after the click while The First was mid-chapter.',
    ulTerms: ['Agent', 'Encounter'],
    // The payment writes the held compulsion onto the mortal; the decision reads it,
    // flags the entry (`compelledTarget`, read by the cap and breath stages) and folds
    // the whisper pull into the board (`whisperPull`). Pure helpers: premonitionSteer.ts.
    mechanism: { kind: 'node-prop', symbols: ['compulsionTargetTemplateId', 'whisperPull', 'compelledTarget'] },
    writeSites: ['src/engine/premonitionActions.ts'],
    readSites: [
      'src/engine/phaseAgentDecision.ts',
      'src/engine/decisionBoard.ts',
      'src/engine/encounterFilterPipeline.ts',
    ],
    verifiedLive: {
      date: '2026-10-09',
      evidence:
        'Playwright at 1920×1080 on ?view=game&seeded&size=medium (worktree Vite): forcePremonition(The First, whisper), paid "Seek the path of Gold" → toast "Kael Thornweaver is subtly drawn toward Seek the path of Gold"; after tick(1) the decision_board_comparison trace\'s top three entries were all Gold encounters carrying whisperPull 1.596. premonitionSteer.integration.test.ts (seed 42, generated world): a compulsion paid mid-chapter is held past the old 3-tick window and taken at the next decision (motiveReceipt.templateId = the paid template).',
    },
  },
  {
    id: 'god-leans-mortal-crossroads',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: ENCOUNTERS,
    intent:
      'The god leans on one road a threaded mortal weighs, and the mortal still chooses (THR-1926, Law 9). `placeCrossroadsLean` writes a held lean (`crossroadsLean`: family, template, target, direction) onto the mortal without spending — the caller spends through `withEssenceSpend(…, \'crossroads\')`. At the mortal\'s next full decision the phase pulls an encounter target onto the board (`findHeldEncounter`), `scoreUnifiedBoard` multiplies the matching entry by `crossroadsLeanMultiplier` (×2 toward, ×0.5 away), and the lean resolves followed / resisted / lapsed with one trace and one toast carrying the mortal\'s answer. THR-2188: before the filter pipeline the phase also reads a held encounter lean (`readCrossroadsLean`) and flags its cache entry `leanedRoad` on a per-decision copy, so `capWithDiversity` Phase 1e-ter keeps that one road past the cap (not through the story breath). With `CROSSROADS_LEAN_WAITS_FOR_ROAD` on, a held lean whose road is on neither list waits for the next full decision (`crossroads_lean_waiting`) instead of lapsing, until `CROSSROADS_HOLD_MAX_TICKS`. THR-2189: with `CROSSROADS_AWAY_WAITS_FOR_REACH` on, a held *away* lean whose road is on the board but is not the mortal\'s unleaned first choice (`awayLeanWaitsForReach`, reading `boardWinnerWithoutLean`) also stays held across decisions until the mortal reaches for that road again, so an away `followed` always has `leanTurned`; `placeCrossroadsLean` refuses away on a work (`away_on_a_work`) and the row offers none.',
    ulTerms: ['Agent', 'Encounter', 'Undertaking'],
    mechanism: { kind: 'node-prop', symbols: ['crossroadsLean', 'crossroadsLeanMultiplier', 'placeCrossroadsLean', 'leanedRoad', 'CROSSROADS_LEAN_WAITS_FOR_ROAD', 'awayLeanWaitsForReach', 'CROSSROADS_AWAY_WAITS_FOR_REACH'] },
    writeSites: ['src/engine/crossroadsActions.ts'],
    readSites: [
      'src/engine/phaseAgentDecision.ts',
      'src/engine/crossroadsDecision.ts',
      'src/engine/decisionBoard.ts',
      'src/engine/encounterFilterPipeline.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-11-06',
      evidence:
        'THR-1926. crossroads.integration.test.ts (seed 42, generated world, the bonded First): a lean placed on The First\'s written snapshot resolves at the next full decision with exactly one crossroads_lean_outcome trace and one divine_crossroads toast, and the property is cleared. crossroadsBoard.test.ts: the board multiplies only the exact instance of either family and records `crossroadsLean` on the entry; an unleaned board is byte-identical; toward the second road of a leaning mortal → followed, toward the third of a set mortal → resisted, past the hold → lapsed_expired.',
    },
  },
  {
    id: 'decision-board-crossroads-snapshot',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A threaded mortal\'s next roads are read off the board that actually decides (THR-1926, Law 18). At each full decision `phaseAgentDecision` writes `crossroads` on every mortal the god threads: the board\'s entries in order, minus the road just taken and secret cells (`isSecretCellId`), cut at `CROSSROADS_OPTION_COUNT`. `placeCrossroadsLean` validates a lean against it and prices it by rank; `settledness` and `forecastLean` read it with the decision\'s own multiplier. The page row (`crossroadsRow.ts`) and the torn badge (`crossroadsBadgeModel.ts`, via `crossroadsTornName`) read the same field (THR-1928).',
    ulTerms: ['Agent', 'Encounter', 'Undertaking'],
    mechanism: { kind: 'node-prop', symbols: ['crossroads', 'buildCrossroadsSnapshot', 'settledness', 'forecastLean'] },
    writeSites: ['src/engine/phaseAgentDecision.ts'],
    readSites: [
      'src/engine/crossroadsActions.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-11-06',
      evidence:
        'THR-1926. crossroads.integration.test.ts (seed 42): The First\'s full decisions write a `crossroads` snapshot with options, and placeCrossroadsLean accepts a road from it. crossroads.test.ts: the snapshot drops the taken entry and secret cells and keeps board order; settledness boundaries (exactly 0.5 reads set, 0.85 torn); every forecastLean branch and not_enough in both directions on every set snapshot. debug-bridge.test.ts: getCrossroads returns snapshot, settledness and per-option forecasts.',
    },
  },
  {
    id: 'compelled-work-answers-at-archive',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: NARRATIVE,
    intent:
      'Compelled work always says how it ended (THR-2068). When the decision takes a paid compulsion, the created action carries `compelledByGod`; `buildChapterRecord` copies it onto the `ChapterRecord` as `compelled`, and the orchestrator\'s archive loop raises one `divine_steer_done_*` toast ("Your will is done. The Haggle: Morthane held.", in the chapter\'s own band word) via `buildCompulsionDoneEvents`. Before, a compelled chore ran as daily life and no line ever said how it ended.',
    ulTerms: ['Agent', 'Encounter'],
    mechanism: { kind: 'node-prop', symbols: ['compelledByGod'] },
    writeSites: ['src/engine/phaseAgentDecision.ts'],
    readSites: ['src/engine/chapterArchive.ts'],
  },
  {
    id: 'chapter-growth-marks-reach-tile',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'The sheet says what grew (THR-2149). The person sheet\'s reach tiles read the chapter archive\'s `aftermathSummary` growth changes through `recentReachGrowth` (`engine/views/reachGrowthMarks.ts`): the newest growth per reach inside `SHEET_GAIN_MARK_WINDOW_TICKS` draws the Aftermath\'s ▲ cluster beside the reach word, and its hover names the chapter. A ▲▲ gain usually leaves the 0.2-wide tier word unchanged, so before this the Aftermath and the sheet disagreed. Read only; nothing is written.',
    ulTerms: ['Agent', 'Encounter'],
    mechanism: { kind: 'node-prop', symbols: ['aftermathSummary'] },
    writeSites: ['src/engine/chapterArchive.ts'],
    readSites: ['src/engine/views/reachGrowthMarks.ts'],
  },
  {
    id: 'chapter-archive-feeds-warm-recap',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'While you were away (THR-2184). On a `?warm=<ticks>` arrival the warm-up card becomes a recap: `buildWarmRecap` (`engine/views/warmRecap.ts`) reads The First\'s non-routine `chapterArchive` records resolved inside the warm window and names the newest two in the Aftermath\'s own `outcomeSentence`, folding the rest into a count line, plus the live chapter The First is in the middle of. The newest one\'s `actionId` is where "Read it in the Ledger" opens. Read only; nothing is written.',
    ulTerms: ['Encounter', 'The First'],
    mechanism: { kind: 'node-prop', symbols: ['chapterArchive'] },
    writeSites: ['src/engine/chapterArchive.ts'],
    readSites: ['src/engine/views/warmRecap.ts'],
  },
  {
    id: 'dominion-bands-feed-warm-recap',
    producerSystem: QUINTESSENCE,
    consumerSystem: NARRATIVE,
    intent:
      'The god\'s places in the warm recap (THR-2184). `readWarmRecapBands` reads each place\'s band live through `dominionOf`, the read `afterSpherePressure` writes into the dominion ledger. It does not read the ledger itself, which is empty before a warm-up\'s first tick; the ledger is only a fallback when the live read throws. `snapshotWarmRecap` reads once after the opening gifts settle and before the first warm tick; `buildWarmRecap` reads again at arrival and names places that slipped from Touched or better, and places that rose to Held or Sovereign. The diff stands in for the day lines, which `recentEvents` has dropped by the end of a long warm-up. The rival behind a slip is never named (THR-2172). Read only.',
    ulTerms: ['Dominion'],
    mechanism: { kind: 'function', symbols: ['dominionOf'] },
    writeSites: ['src/engine/dominion.ts'],
    readSites: ['src/engine/views/warmRecap.ts'],
  },
  {
    id: 'meeting-leans-on-nature',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      'A meeting lean shows on Nature (THR-2149). `meetingLeans` (`engine/agentDetail.ts`) reads the thread edge\'s `meetingChoiceRecord.formativeOutcomes` and returns the pole each formative test wrote, in the axis registry\'s word; the person sheet\'s Nature row adds a "leaning {word}" chip when that word is not already shown. The fate line says "leans {x} now", so the promise and the sheet agree. Read only.',
    ulTerms: ['Agent', 'Encounter'],
    mechanism: { kind: 'edge-prop', symbols: ['formativeOutcomes'] },
    writeSites: ['src/engine/meetingEncounter.ts'],
    readSites: ['src/engine/agentDetail.ts'],
  },
  {
    id: 'player-action-receipts-queue',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'A resolved player cast queues a Divine Receipt the UI surfaces as a toast or a receipt dialogue. THR-1002 added a second reader so the card a cast was made from wears that cast\'s fate word (Law 37); since THR-1992 that card is the Inspector\'s Act row (`buildActOn` → `ActOnCardVM.fate`, the latest receipt whose template and target match the subject). The row never computes a band — the queue stays the sole authority on how a cast landed.',
    mechanism: { kind: 'node-prop', symbols: ['playerActionReceipts', 'withFates'] },
    writeSites: ['src/engine/playerReceipts.ts'],
    readSites: [
      'src/components/Game/GameView.tsx',
      // THR-1992: the Act row card wears the fate word of its last cast on the subject (Law 37).
      'src/engine/views/subjects/actOn.ts',
      'src/engine/views/subjects/pageResolvers.ts',
      'src/debug-bridge.ts',
      // THR-1875: an unacknowledged toast-tier receipt is a Needs-you Waiting row.
      'src/engine/views/needsYou.ts',
    ],
  },
  // -- The alert channel -> Needs you (THR-1875, frame plan § F5) --------------
  // The channel was produced and rendered nowhere (AlertBar was never mounted), and
  // it overwrote a same-kind alert in the same tick — a silent drop. Needs you's News
  // group is its first production reader; the router now appends, trims by age with a
  // counted safety cap, and the view model coalesces a burst into one row.
  {
    id: 'alert-channel-to-needs-you',
    producerSystem: NARRATIVE,
    consumerSystem: NARRATIVE,
    intent:
      'Alert-level tick events reach the player as Needs-you News rows. The router keeps every alert it routes (only a repeated `sourceEventId` drops), lapses them after `NEEDS_YOU_NEWS_KEEP_DAYS` × `TICKS_PER_DAY` ticks and counts any trimmed at `ALERT_SAFETY_CAP` on `alertsTrimmedAtCap`; `buildNeedsYou` applies the same window and turns a same-kind burst in one tick into one row "· and N more like it". The interrupt registry’s `held` list feeds the Held group, so a moment waiting behind the one on screen is named.',
    ulTerms: [],
    mechanism: { kind: 'function', symbols: ['routeNotifications', 'trimAlerts', 'buildNeedsYou', 'NEEDS_YOU_PRODUCERS', 'resolveInterrupts'], module: 'src/engine/views/needsYou.ts' },
    writeSites: ['src/engine/notificationRouter.ts', 'src/engine/views/interruptRegistry.ts'],
    readSites: ['src/engine/views/needsYou.ts', 'src/components/Game/GameView.tsx', 'src/components/Game/frame/NeedsYou.tsx'],
  },
  // THR-1896 — the News row lapses; the Chronicle keeps the line.
  {
    id: 'alert-channel-to-chronicle',
    producerSystem: NARRATIVE,
    consumerSystem: NARRATIVE,
    intent:
      'Every alert-channel tick event that reaches News also writes one Witness-voice Chronicle line in its own words (`playerProse ?? message`), so news that lapses out of Needs you can be reread. `phaseAlertChronicle` runs last among the tick\'s event phases (after the post-narrative slot, where mandate alerts are raised) and skips an id the Chronicle already holds, a type `ALERT_CHRONICLE_POLICY` exempts, and an alert the threading gate suppresses. Each alert site carries an `// alert-chronicle: <type>` marker; `alertChronicle.test.ts` fails on an unclassified one. Traced as `chronicle.intake.alert`.',
    ulTerms: ['Chronicle'],
    mechanism: { kind: 'property', symbols: ['chronicleEntries'] },
    writeSites: ['src/engine/alertChronicle.ts'],
    readSites: ['src/engine/views/ledgerRail.ts'],
  },
  {
    id: 'receipt-event-band-toast',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent: 'A receipt toast carries its outcome band so the toast accent matches how the cast landed.',
    mechanism: { kind: 'event', symbols: ['band'] },
    writeSites: ['src/engine/playerReceipts.ts'],
    readSites: ['src/engine/notificationRouter.ts'],
  },

  // ── Player-cast outcome variance (THR-728) ────────────────────────────────
  {
    id: 'wheel-slot-card-face',
    producerSystem: ENCOUNTERS,
    // The registry classifies by domain rather than by layer, and every other
    // UI-consuming row is filed under the domain it serves. The action card is
    // where a god decides to spend essence, so this is the divine economy's
    // surface — not a "UI" subsystem, which the registry deliberately has none of.
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A `WheelSlot` is read as a `CardFaceModel` by `actionCardModel`, so the action card and the nudge card render the same primitive (THR-1002). Law 28: the registry row\'s rendering *is* this face. The slot carries the words — `crudType`, `reach`, `scaleWord`, `upkeepWord`, `forecastTier`, `templateId` — and the adapter chooses vocabulary for them; it never computes a fact of its own. Every numeral the retired card printed (cost badge, `{n} hex`, `{X}% risk`, the per-tick rate) now lives behind the designer-view line.',
    ulTerms: ['UnifiedActionTemplate'],
    mechanism: {
      kind: 'function',
      symbols: ['actionCardModel', 'CardFaceModel'],
      module: 'src/components/Game/actionCardModel.ts',
    },
    writeSites: ['src/components/Game/actionCardModel.ts'],
    readSites: [
      'src/components/Game/ActionCard.tsx',
      'src/components/shared/CardFace.tsx',
      'src/components/StyleGuide/StyleGuide.tsx',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        'THR-1002: `getTargetActionSlots` populates `templateId`, `crudType` and the hardest step\'s `reach` alongside the three THR-1002 readout fields; `ActionCard` renders `CardFace` through `actionCardModel` and has no layout of its own. `ActionCard.test.tsx` asserts no digit appears anywhere on a fully-populated card and no `[A-Z]{3,} · [A-Z]{3,}` type line survives; `ActionDrawer.test.tsx` asserts the same over the whole drawer plus no `\\p{Extended_Pictographic}`. `NudgeCard.snapshot.test.tsx` (written before the extraction) still passes unchanged, which is the proof the nudge face was not moved to accommodate the action face.',
    },
  },
  {
    id: 'authored-step-difficulty-player-resolution',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Authored step difficulty finally prices a player cast. 82 of 136 ascendant-castable templates carried difficulties 0.1–0.6 that the player branch discarded before this contract existed; the same value now feeds the shared capability-vs-difficulty roll, floored at success-at-cost.',
    ulTerms: ['Domain Capability', 'UnifiedActionTemplate'],
    mechanism: { kind: 'function', symbols: ['resolveUncontestedStep', 'difficulty'], module: 'src/engine/unifiedActionResolution.ts' },
    writeSites: ['src/data/unified-action-templates.ts'],
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/targetActions.ts',
      'src/engine/playerCastReadout.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        'THR-728: `unified-action-templates.ts` authors `steps[].difficulty`; `resolveUncontestedStep` reads it for `source === \'player\'` (the auto-success early-return is now gated behind `PLAYER_CAST_VARIANCE_ENABLED`), and `targetActions.ts` reads the same field via `maxStepDifficulty` to render the focused card\'s risk line. Measured over 400 seeds: the outcome set for a positive-difficulty cast is >1 band. THR-1073 rerouted both read sites through `tierScaledDifficulty`: a step declaring `difficultyContext: \'target_tier_scaled\'` treats its authored `difficulty` as a tier-1 baseline and resolves the real value from the target\'s tier. Both sites resolve through the same helper, so the card\'s risk line cannot drift from the roll; a step without the marker is returned unchanged. THR-1002 moved the card\'s read from a risk *sentence* to a forecast tier *word*: `castForecastProbability` (`playerCastReadout.ts`) is now the third read site, and the word is `classifyForecastTier` of the probability the roll uses. Re-verified 2026-09-10 by pinning it against `resolveUncontestedStep` driven for real rather than against `computeResolutionThreshold` — which found two live divergences the threshold-only pin had been green over: the below-floor lift is to the *scale* floor (a fresh god\'s local cast read `perilous` at 0.354 where the roll gives 0.65 → `favorable`), and a difficulty-0 step short-circuits to `probability: 1` above every scale adjustment, so it is `fated` at every scale.',
    },
  },

  // ── The forecast is the roll (THR-1579, forecast window S2) ───────────────
  {
    id: 'planner-forecast-equals-roll',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A mortal chooses what to attempt by forecasting its odds, and the forecast is the number the dice use. The planner (`estimateStepProbability`, `forecastStepProbabilities`) forecasts every cache-entry step through `forecastActionAtScale` / `scaledStepProbability` at the template\'s `scale` — the same scale offset, difficulty cap and post-roll floor `resolveStepCore` applies — and the cache stores authored difficulty, since the roll never applies the late-game or danger multipliers (`PLANNER_DIFFICULTY_MULTIPLIERS_ENABLED = false`). Only what a mortal cannot foresee (a god\'s nudges, a company assist, push/resist) sits outside it. Standing modifiers (items, conditions, the effect family, terrain, place conditions, sphere alignment) sit on both sides since THR-1535: the roll adds `computeStandingModifierTotal`, and the planner adds the same per-reach total through a `createStandingModifierReader` built once per decision pass.',
    ulTerms: ['Domain Capability', 'UnifiedActionTemplate', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['forecastActionAtScale', 'scaledStepProbability', 'applyScaleDifficultyAdjust'],
      module: 'src/engine/scaledForecast.ts',
    },
    writeSites: ['src/engine/resolutionScaleAdjust.ts', 'src/engine/stepResolutionCore.ts', 'src/engine/encounterCache.ts'],
    readSites: ['src/engine/plannerForecast.ts', 'src/engine/encounterScoring.ts'],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        'THR-1579: `plannerForecastParity.test.ts` builds real cache entries (`EncounterCacheManager.buildFullCache` over ten location kinds) and, for a novice, a journeyman and a specialist, compares the planner\'s step probability against `previewStepProbability` — the roll\'s own derivation run dry — on 1,470 steps across local, regional and cosmic scale: equal to 9 decimal places on every step (the plan\'s KPI is mean ≤ `KPI_FORECAST_PARITY_MAX` 0.02), and the expected-utility path within one d100 point. Before the fix the plan\'s named case (capability 0.55, local, d 0.45) forecast 0.10 and rolled 0.65. The same file pins the engagement forecast `F` as the exact product of per-step survival (critical failure always ends; plain failure only on `fail_action`), carried on `ScoredCandidate` and the `encounter_scoring` trace. THR-1535 (2026-09-25): the same file re-runs all 1,470 steps with the mortal carrying a passive +0.05 charm on three reaches and standing on a mountain — the gear and ground move 149 of them, and planner equals resolver to 9 decimals on every one.',
    },
  },

  // ── Target-derived action price (THR-1073) ────────────────────────────────
  {
    id: 'authored-tier-ramp-target-scaled-price',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'The authored per-tier advancement ramp reaches the player. `TIER_ADVANCEMENT_ESSENCE_COST` / `TIER_ADVANCEMENT_DIFFICULTY` / `TIER_ADVANCEMENT_DURATION` author a 3-row ladder, but only row 1 had a consumer — a static template step cannot read its target\'s tier — so advancing a Mundane artifact and a Mythic one both cost 4 essence at difficulty 0.20, and both took 2–3 ticks.',
    ulTerms: ['UnifiedActionTemplate', 'Attachment Tier'],
    mechanism: { kind: 'function', symbols: ['tierScaledEssenceCost', 'tierScaledDifficulty', 'tierScaledDuration', 'essenceCostContext'], module: 'src/engine/targetTierScaling.ts' },
    writeSites: ['src/data/attachment-tier-content.ts', 'src/data/unified-action-templates.ts'],
    readSites: [
      'src/engine/targetActions.ts',
      'src/engine/playerCastDispatch.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/engine/unifiedActionLifecycle.ts',
    ],
    verifiedLive: {
      date: '2026-08-13',
      evidence:
        'THR-1073: `attachment-tier-content.ts` authors the ramp and `unified-action-templates.ts` opts `artifact.enchant`/`artifact.empower` in via `essenceCostContext` + `difficultyContext: \'target_tier_scaled\'`. Three read sites resolve it — `targetActions.ts` (card price, affordability gate, displayed risk), `playerCastDispatch.ts` (essence actually charged, with the buff discount applied to the resolved price), `unifiedActionResolution.ts` (the difficulty rolled against). Falsified by removing the marker from `artifact.enchant`: exactly three assertions go red including `expected 4 to be greater than 4`, while `artifact.empower` stays green. `targetTierScaling.test.ts`, 15 assertions. THR-1100 completed the third row of the ramp — `tierScaledDuration` under the *same* per-step marker, read by `unifiedActionLifecycle.ts` at both duration draws (`createUnifiedAction` and `advanceStep`), which now take the target\'s properties from the five production call sites that hold the graph. Falsified by neutering the helper to return the authored range: 7 of 10 assertions go red including `expected 2 to be greater than 2`. `targetTierScalingDuration.test.ts`, 10 assertions.',
    },
  },
  {
    id: 'ascendant-affinity-cast-capability',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      "The ascendant's persisted reach affinities become its capability for a cast — the god's innate aptitude is not on the raw scale `computeRawScore` walks, so a literal read left every cast at capability 0.02 and one reachable outcome band.",
    ulTerms: ['Domain Capability', 'Reach'],
    mechanism: { kind: 'node-prop', symbols: ['domainAffinities', 'computeCapabilityWithRawBonus'] },
    writeSites: ['src/engine/ascendant.ts'],
    readSites: ['src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        "THR-728: `createAscendant` writes `domainAffinities` (2–5 per reach); `resolveUncontestedStep` reads it via `getAscendantDomainAffinities` and maps it onto the raw scale with `ascendantCastRawBonus` before `computeCapabilityWithRawBonus`. Deliberately NOT wired into `computeRawScore`, so THR-613's Deepening tier-crossings keep reading the score they were tuned against (pinned by a test).",
    },
  },

  // ── Companies & Group Travel (THR-74) ─────────────────────────────────────
  // Movement & Colocation and Encounters were both ⚪ UNAUDITED; these rows are
  // their first contract entries for the surfaces this ticket touches
  // (audit-on-touch, verified by grep at implementation time, not transcribed
  // from the plan's intentions).
  {
    id: 'company-membership-excludes-faction-reads',
    producerSystem: COMPANIES,
    consumerSystem: FACTIONS,
    intent:
      'A member of a group — a company, and since THR-1297 a network — is not a member of a faction by that name; faction rank, allegiance display and heraldry must keep reading the faction.',
    ulTerms: ['Company', 'Faction'],
    mechanism: { kind: 'edge-prop', symbols: ['getFactionMembershipEdges', 'isGroupMembershipTarget'] },
    // The guard itself is the producer: groupFormation mints the colliding
    // `member_of` edge, but what every faction reader consumes is this filter.
    // THR-1297 moved the *rule* behind it into `engine/groupShape.ts` so the
    // discriminator has one home instead of two hand-mirrored copies.
    writeSites: ['src/engine/graphQueries.ts', 'src/engine/groupShape.ts'],
    readSites: [
      'src/engine/graphQueries.ts',
      'src/engine/anointSuccessor.ts',
      'src/engine/contextBuilder.ts',
      'src/engine/notableAgendas.ts',
      'src/engine/detailPageResolvers.ts',
      // THR-1297 slice 1 brought the remaining agent-sourced raw readers in; the
      // full list is the sweep recorded in the evidence below.
      'src/engine/factionReputation.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/engine/retinue.ts',
      'src/engine/siegeResolution.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        'THR-1297 slice 1 completed the sweep THR-74 started: 48 further agent-sourced `member_of` reads that treated any target as "their faction" now route through getFactionMembershipEdges, taking the routed total to 62 of the 69 raw call sites. The 7 that remain raw are deliberate and annotated in place — army-sourced reads (an army really is member_of its faction), the three group-scoped resolvers that exist to find the company, and reputation.ts\'s target-addressed a→b finder, whose membership leg must keep resolving standing with one\'s own company. The rule itself moved to engine/groupShape.ts (getGroupKind → groupKind tag first, pre-THR-1297 property-presence as back-compat fallback), retiring the hand-mirrored copy in graphQueries.ts. This is what makes the network kind safe: isFactionMembershipEdge rested on "companies are the only non-faction member_of target", which a network (THR-1288, member_of contact edges) makes false. One live defect fixed in passing — strategicActionCandidates.ts\'s `faction` target rule returned a company as a faction target. Non-vacuous by src/engine/__tests__/factionMembershipGolden.test.ts (11 tests): a differential over real seeded worlds (42, 99) re-deriving the pre-THR-1297 rule inline and asserting the wrapper agrees agent-by-agent, with a company constructed into each world because a tick-0 world has none — falsified 5-of-11 red with isGroupMembershipTarget stubbed to false (the per-seed differentials stayed green before the constructed company was added, which is the vacuity the pin closes). Full suite 18532 green; 30-tick seed-42 CLI smoke reached tick 30 with 377 agents.',
    },
  },
  {
    id: 'company-drives-member-movement',
    producerSystem: COMPANIES,
    consumerSystem: 'Movement & Colocation',
    intent: 'A company travels as one — members share a destination instead of wandering off separately.',
    ulTerms: ['Company'],
    // `movementState` is the carrier: groupMovement writes it, phaseMovement
    // executes it on the very next phase. Greping the carrier (not the internal
    // helper names) is what proves the two ends are actually connected.
    mechanism: { kind: 'node-prop', symbols: ['movementState'] },
    writeSites: ['src/engine/groups/groupMovement.ts'],
    readSites: ['src/engine/phaseMovement.ts', 'src/engine/movementExecution.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'phaseGroups writes members\' MovementState and phaseMovement (next phase in runTick) executes it. 72-tick CLI smoke, seed 42 medium: "The Watch of the Nameless Road" members Nareth and Hestia both at Wolfton; "The Steadfast Sparrows" both at Shadow-shade.',
    },
  },
  {
    id: 'company-position-derives-from-leader',
    producerSystem: COMPANIES,
    consumerSystem: 'Movement & Colocation',
    intent:
      'A company has no position of its own — asking where it is means asking where its leader is, so there is never a second spatial truth to drift.',
    ulTerms: ['Company'],
    mechanism: { kind: 'function', symbols: ['getGroupPosition'] },
    writeSites: ['src/engine/groups/groupQueries.ts'],
    readSites: ['src/debug-bridge.ts', 'scripts/cli.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'Company nodes carry no located_at edge; locked by src/engine/groups/__tests__/groupLifecycle.test.ts § "never attaches a located_at edge to the company node".',
    },
  },
  {
    id: 'reunite-rides-draw-together-convergence',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'A god calling a dead company back does not invent a new kind of pull — the scattered feel exactly the tug Draw Together uses, so their own encounter choices bend homeward.',
    ulTerms: ['Company', 'Draw Together'],
    // The contract is the *property triple*, not a function: reunite_company writes
    // the same convergePullHexCol/_HexRow/_UntilTick keys that computeConvergenceBonus
    // reads. Writing them under any other name would leave Reunite inert while every
    // test that only checked "a window opened" still passed — which is why the
    // property names, not the op, are the mechanism named here.
    mechanism: {
      kind: 'property',
      symbols: ['convergePullHexCol', 'convergePullHexRow', 'convergePullUntilTick'],
    },
    writeSites: ['src/engine/graphOpExecutor.ts'],
    readSites: ['src/engine/encounterScoring.ts', 'src/engine/groups/groupFormation.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'src/engine/groups/__tests__/reuniteSunder.test.ts § "opens the window and stamps Draw Together\'s convergence pull on former members" asserts all three property names on every gatherable former member after the op. Falsified during authoring: renaming the written key to convergePullUntilTickBROKEN fails that test, so the guard is not vacuous.',
    },
  },
  {
    id: 'draw-together-carries-caster-sphere-to-the-name',
    producerSystem: COMPANIES,
    consumerSystem: COMPANIES,
    intent:
      'A company gathered by a god carries that god in its name — the sphere the verb was cast under reaches the naming of the company it produces, one tick later.',
    ulTerms: ['Company', 'Draw Together', 'Sphere'],
    // The carrier is a property on the *pulled mortals*, because the company does not
    // exist when the op fires — the formation scan mints it later and reads the flavor
    // back off whichever member it gathered. Named here for the reason THR-770 exists:
    // this whole path failed silently for the life of the feature. `generateGroupName`
    // ends in `?? []`, so a write/read key mismatch produces a perfectly ordinary name
    // with no warning, no throw, and no failing test — indistinguishable from a god
    // who simply had no alignment.
    mechanism: {
      kind: 'property',
      symbols: ['convergePullSphere'],
    },
    writeSites: ['src/engine/graphOpExecutor.ts'],
    readSites: ['src/engine/groups/groupFormation.ts'],
    verifiedLive: {
      date: '2026-08-06',
      evidence:
        'src/engine/__tests__/graphOpExecutor.drawTogether.test.ts § "stamps the caster\'s primary sphere on every mortal it pulls" asserts the written key; src/engine/groups/__tests__/groupFormationCause.test.ts § convergencePullSphere asserts the read, including that an expired pull is ignored. The read end is falsified independently by src/data/__tests__/group-name-content.test.ts, which requires the sphere pool to change generated output — a dead key leaves it byte-identical, which is exactly the state THR-770 found.',
    },
  },
  {
    id: 'reunion-reads-the-edges-not-the-roster',
    producerSystem: COMPANIES,
    consumerSystem: COMPANIES,
    intent:
      'Who once rode with a company survives its ending — the record is the membership edges dissolution stamped, never the roster it emptied.',
    ulTerms: ['Company'],
    // The carrier is the *edge property*, not the accessor function. `dissolveGroup`
    // stamps `leftAtTick` on every `member_of` edge instead of removing it (while
    // clearing the node's `roster` to `[]`), and `getFormerGroupMembers` walks those
    // stamped edges. Naming the accessor as the mechanism was the first draft and it
    // classified LEAKED — the functions live in groupQueries.ts, so the declared
    // producer had none of the symbols. Impediment #206's rule applies: declare the
    // symbol that really crosses the boundary, not the one you had in mind.
    mechanism: { kind: 'property', symbols: ['leftAtTick'] },
    writeSites: ['src/engine/groups/groupDissolution.ts'],
    readSites: [
      'src/engine/groups/groupQueries.ts',
      'src/engine/groups/groupFormation.ts',
    ],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'src/engine/groups/__tests__/reuniteSunder.test.ts § "the cleared-roster trap" asserts roster === [] after dissolveGroup *and* that getFormerGroupMembers still returns all three riders — so a roster-based implementation fails the same test that documents why.',
    },
  },
  {
    id: 'sunder-window-amplifies-company-decay',
    producerSystem: COMPANIES,
    consumerSystem: COMPANIES,
    intent:
      'A sundered company comes apart faster and more visibly — quarrels bite harder, people leave sooner, and the drama pool starts telling the story before the numbers justify it.',
    ulTerms: ['Company', 'Group Cohesion'],
    mechanism: { kind: 'function', symbols: ['isGroupSundered'], module: 'src/engine/groups/groupQueries.ts' },
    writeSites: ['src/engine/graphOpExecutor.ts'],
    readSites: [
      'src/engine/groups/groupCohesion.ts',
      'src/engine/groups/groupDissolution.ts',
      'src/engine/groups/phaseGroups.ts',
    ],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'src/engine/groups/__tests__/reuniteSunder.test.ts § "Sunder read sites" measures the doubled dissent delta against the plain constant, confirms non-dissent events are untouched, and confirms an open Bless window still suppresses first (the two windows are read independently and neither cancels the other).',
    },
  },
  {
    id: 'a-concealed-sale-ends-the-company-that-was-sold',
    producerSystem: ENCOUNTERS,
    consumerSystem: COMPANIES,
    intent:
      'A member who took coin for what the company knew is why it ends — the sale is recorded as the dissolution reason, not laundered into the collapse it caused.',
    ulTerms: ['Company', 'Hidden Mark', 'Group Cohesion'],
    // The carrier is `state.hiddenMarks`, not the effect kind that fills it.
    // `encounterAftermath` executes a `hidden_mark` effect into that array;
    // `findCompanyBetrayer` reads it back and matches on `category === 'betrayal'`.
    // Declaring `hidden_mark` here would name the authoring vocabulary rather than
    // the thing that crosses the boundary — impediment #206's rule, and the same
    // trap the sibling `reunion-reads-the-edges-not-the-roster` row records.
    mechanism: { kind: 'property', symbols: ['hiddenMarks'] },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/groups/groupDissolution.ts'],
    verifiedLive: {
      date: '2026-08-18',
      evidence:
        'src/engine/groups/__tests__/groupLifecycle.test.ts § "betrayal dissolution (THR-1174)" drives the reason through runGroupUpkeep and reads it off the result — never by passing the literal to selectPartingVariant, which is how this contract sat consumer-only for months. Disabling the trigger fails 3 of its rows; the negative rows (floor, category, former member, holding company) stay green by design.',
    },
  },
  {
    id: 'company-assist-shapes-resolution',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'Companions make each other better at what they attempt — the best-suited member acts and the others assist, capped so a crowd is not an auto-win.',
    ulTerms: ['Company', 'Group Cohesion'],
    mechanism: { kind: 'function', symbols: ['resolveGroupStep'], module: 'src/engine/groups/groupResolution.ts' },
    writeSites: ['src/engine/groups/groupResolution.ts'],
    // PR 2a un-pinned this row: the call site now exists inside
    // resolveUncontestedStep, and the eligibility sweep opens 63 shipped
    // templates to companies so the path is actually reachable in play.
    // `resolutionModifiers.ts` was dropped from the read sites — the plan named
    // it as a candidate, but the hook went in at the capability/modifier
    // computation instead, and the symbol does not appear there (impediment #206:
    // declare the symbol that really crosses the boundary, not the intended one).
    readSites: ['src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'src/engine/groups/__tests__/groupResolutionWiring.test.ts drives resolveUncontestedStep end-to-end and asserts the payload, not just the call: a weak leader in a company resolves above his own solo capability (best-member substitution), a solo agent and a company holding a non-group-affinity template both resolve at exactly the solo capability, and the resolution.input trace carries groupId/actingMemberId/groupAssistCount/groupBonus. An emptied company falls back to the individual path without throwing.',
    },
  },
  {
    id: 'company-gates-exclusive-content-reachability',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'Some expeditions can only be attempted by a company — a grouped agent may draw a party-exclusive template, but only when their company can field enough living members for it.',
    ulTerms: ['Company'],
    mechanism: { kind: 'function', symbols: ['livingGroupMemberCount'] },
    writeSites: ['src/engine/groups/groupQueries.ts'],
    readSites: ['src/engine/unifiedCandidates.ts'],
    // Un-pinned by PR 2b: three `['group']`-only delve templates now ship in the
    // registry (encounter.sunken_vault / broken_span / hollow_watch), so the gate
    // has a live consumer. The row is exercised end-to-end against real content,
    // not just synthetic fixtures.
    verifiedLive: {
      date: '2026-07-24',
      evidence:
        'src/data/__tests__/partyExclusiveDelves.test.ts drives generateUnifiedCandidates against the actual authored delves: a company of 2 at a dungeon draws encounter.sunken_vault, while a solo agent at the same place draws nothing. Content-integrity tests assert all three delves carry actorAffinities exactly ["group"] (never swept to include "individual") and minGroupMembers: 2, in both ENCOUNTER_TEMPLATES and the assembled UNIFIED_ACTION_TEMPLATES. The synthetic-fixture unit tests (src/engine/__tests__/unifiedCandidates.test.ts § "Group-exclusive reachability") still lock the gate mechanics.',
    },
  },

  // ── Band opposition (THR-731 PR 2) ────────────────────────────────────────
  // Contested-pair resolution was ⚪ UNAUDITED; this is its first contract row,
  // written audit-on-touch and grep-verified at implementation time.
  {
    id: 'band-opposition-pairs-contested-resolution',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'A company that walks into a band fights it — the two resolve as one contested encounter rather than each rolling alone against the scenery.',
    ulTerms: ['Company', 'Group Cohesion'],
    // `opposingGroupId` is the carrier the two ends agree on. THR-74's plan named
    // this field but never shipped it (zero hits across src/ at plan time); PR 2
    // adds it, so this row lands LIVE with symbols on both sides rather than as an
    // intention still owed.
    mechanism: {
      kind: 'node-prop',
      symbols: ['opposingGroupId', 'collectBandOppositions'],
      module: 'src/engine/groups/bandOpposition.ts',
    },
    writeSites: ['src/engine/groups/bandOpposition.ts', 'src/types/unifiedAction.ts'],
    readSites: ['src/engine/contestation.ts', 'src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'Organic 150-tick CLI run, seed 42 medium (no forcing, no debug spawns): the Temple of the Spheres fielded a defender band, "The Temple of the Spheres\' Sparrows", which was met by Company of the Inn at t81 and by Flintlock\'s Band at t84. Trace at t81: [group_contested] "Company of the Inn came off best against The Temple of the Spheres\' Sparrows. Bagaabraa did not walk away." Both companies carry hostile_to edges with cause group_engagement; the band fell 0.70 → 0.19 cohesion and disbanded through the shipped phaseGroups cascade. Unit-locked by src/engine/groups/__tests__/bandOpposition.test.ts (22 tests) incl. the fail-soft degradation rows.',
    },
  },
  {
    id: 'contested-outcome-band-reaches-the-player',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'Losing a fight reads differently from merely failing — a contested loss says so in the chronicle and the receipt.',
    ulTerms: ['Company'],
    mechanism: { kind: 'function', symbols: ['contestedOutcomeFor', 'contested_won'] },
    writeSites: ['src/engine/groups/bandOpposition.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: ['src/components/Game/ChapterView.tsx', 'src/engine/playerReceipts.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'contested_won/contested_lost shipped with TB-044 and had display strings in ChapterView, a playerReceipts severity mapping, and an isActionSuccess branch — with ZERO producers until this PR (grep at implementation time: the only non-declaration hits were the consumer-side switch arms). phaseUnifiedActionProgress now stamps the band on both sides of a resolved group contest, so the vocabulary the UI was already built to speak finally gets spoken. Locked by bandOpposition.test.ts § "gives the contested outcome band its first production producer".',
    },
  },

  // ── Confrontation family (THR-731 PR 3) ───────────────────────────────────
  {
    id: 'confrontation-content-gated-on-a-live-opponent',
    producerSystem: COMPANIES,
    consumerSystem: ENCOUNTERS,
    intent:
      'An encounter about fighting a particular band is only offered while that band is standing there — a confrontation never surfaces against nobody.',
    ulTerms: ['Company', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['requiresOpposingBand', 'hasOpposingBand'],
      module: 'src/engine/groups/bandOpposition.ts',
    },
    writeSites: ['src/data/encounter-content.ts', 'src/types/unifiedAction.ts'],
    // Both draw paths, deliberately: company content travels two roads and a gate
    // on one of them is not a gate.
    readSites: ['src/engine/unifiedCandidates.ts', 'src/engine/encounterFilterPipeline.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'The gate is enforced on BOTH paths a template reaches an agent by. generateUnifiedCandidates already gated group-exclusive content on minGroupMembers (THR-74); the location-cache path (getEncountersByLocationType → encounterCache → encounterFilterPipeline) had NO actor-affinity stage at all, measured at implementation time: getEncountersByLocationType("ruins") returned 7 group-exclusive templates — including THR-74\'s shipped sunken_vault/broken_span/hollow_watch — with nothing downstream reading actorAffinities, so party-exclusive delves were reachable by solo agents in contradiction of their authoring contract. filterByPrerequisites (stage 3, the pipeline\'s documented prerequisites stage) now enforces both minGroupMembers and requiresOpposingBand. Locked by src/engine/groups/__tests__/confrontationContent.test.ts (27 tests), which asserts both gates on both paths and pins the solo-agent case that was previously open. Re-verified 2026-07-27 under THR-811: the stage-3 gate only ever saw the templates its lookup could resolve, and `getAnyEncounterById` missed 43 of the 213 cache-registrable ids, so on that id set both gates passed unchecked regardless of authoring. The loop now resolves via getUnifiedTemplateById (0 unresolvable), and the swept `withGroupAffinity` copy is what the gate reads — pinned, along with the polarity check that no template becomes NEWLY group-exclusive, by src/engine/__tests__/prerequisiteTemplateResolution.test.ts.',
    },
  },
  {
    id: 'guild-rank-gates-senior-content',
    producerSystem: FACTIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A guild's senior and elite work reaches only members who have earned standing in that guild — a passer-by cannot take a captain's commission because they happened to be standing in the hall.",
    ulTerms: ['Faction', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['minRank', 'meetsFactionRankRequirement', 'RANK_GATED_QUEST_TYPES', 'resolveMetaFactionDefId'],
      module: 'src/engine/factionReputation.ts',
    },
    // The requirement is authored per template on the meta map, not on the template
    // itself — which is why it survived so long unread.
    writeSites: ['src/data/faction-encounter-content.ts', 'src/data/faction-definitions.ts'],
    readSites: ['src/engine/encounterFilterPipeline.ts', 'src/engine/factionMetaScope.ts'],
    verifiedLive: {
      date: '2026-07-26',
      evidence:
        "THR-805. `FACTION_ENCOUNTER_META.minRank` was authored on ~150 template metas and typed at types/faction.ts:72, with NO production reader — its only non-data references were three tests asserting the data round-trips — so every tier-restricted guild template was drawable by any agent at the right location. filterByPrerequisites now consults it for entries whose questType is senior/elite/leadership (RANK_GATED_QUEST_TYPES); the 123 `standard` quest/social metas stay ungated, since minRank is a REQUIRED field and gating on its presence would have closed the entry tier behind mere membership. Rank is derived from member_of.reputation via computeRankFromReputation on every check, never read from the edge's cached rank/role (those refresh only on a tier change, so a decay in progress reads stale). Non-membership closes the gate; unresolvable data (unknown factionDefId, or a minRank naming no tier) fails OPEN, because a typo that silently orphans content is the worse failure. Two adjacent substrates were rejected and are recorded so they are not revived: the `faction_rank:` predicate in effectPredicates.ts reads agentNode.properties.factionRank, which NOTHING writes (grep the assignment side — every other hit is a local display string), so it is permanently 0 and false for any threshold; and FactionRankTier.encounterAccess prefix allowlists are equally unread AND already drifted (merchant_consortium declares mc_trade.* while its templates are mct.*). Non-vacuous by live payload intersection and measured blast radius: 60 rank-gated metas exist, exactly 12 are present in a live tick-150 seed-42 cache (the guild tail THR-779/THR-803 registered), and a live sweep shows the gate closed for a real low-rank member and open for that same member once promoted past the floor. Locked by src/engine/__tests__/factionRankGate.test.ts (14 tests), falsified at 2-of-14 red with the gate disabled. The gate deliberately does NOT depend on resolving the template — it needs only the id and its meta. That independence was load-bearing when it shipped, because the pipeline's `getAnyEncounterById` returned undefined for every cache-registered regional template, leaving the sibling trait/broken/group gates in the same loop inert for those ids. THR-811 closed that gap on 2026-07-27: the loop now resolves via getUnifiedTemplateById, which covers all 213 cache-registrable ids (43 of them were unresolvable before), so the sibling gates are live for this id set too. THR-1155 slice 3 rerouted which faction the gate asks about: the meta row may now be CLASS-SCOPED (factionClass: 'realm'), because a Realm is minted per world as realm.<cultureId> and no static factionDefId can name one — so realm.* court work resolved nothing and the REALM_RANK_LADDER it guards could never be climbed. Both this gate and the sibling join-prerequisite gate now read the faction through resolveMetaFactionDefId (src/engine/factionMetaScope.ts): the Realm the agent has standing with, else the Realm holding the ground the encounter sits on, the latter asked of the map (getLocationHolder) so it can never return the guild or monster faction that holds a town. The ~150 authored rows carry no factionClass and the resolver returns their id untouched, so guild behaviour is unchanged by construction; the one new negative is this gate closing on a class-scoped row that resolves to nothing, which is the direction a gate may fail. Guarded by a shape tripwire (src/data/__tests__/faction-encounter-meta.readsites.test.ts), because a re-introduced direct read of meta.factionDefId would pass every behavioural test in the repo — guild rows resolve to themselves either way, and a realm row read directly resolves to nothing, so the symptom is a court that quietly stops paying standing rather than an exception.",
    },
  },
  {
    id: 'seeded-opponent-survives-to-spawn',
    producerSystem: ENCOUNTERS,
    consumerSystem: COMPANIES,
    intent:
      'A grudge planted against a named band is collected against that same band — or, if it died in the meantime, quietly becomes an ordinary encounter instead of pointing at a corpse.',
    ulTerms: ['Company', 'Encounter'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['opposingGroupId', 'resolveSeedOpposition'],
      module: 'src/engine/encounterSeeding.ts',
    },
    writeSites: ['src/engine/encounterSeeding.ts'],
    readSites: ['src/engine/groups/bandOpposition.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'PR 2 declared PendingEncounterSeed.opposingGroupId and wired findOpposingBand to honour UnifiedAction.opposingGroupId, but nothing carried the value across the seed → action boundary — grep at implementation time found the seed field with zero readers, so a seed naming its enemy dropped it in silence. evaluateEncounterSeeds now re-validates (node exists ∧ isBandNode ∧ groupStatus active ∧ ≥1 living member) and stamps the action. Locked by confrontationContent.test.ts § "evaluateEncounterSeeds — opposingGroupId carry": the live case carries, and dissolved / emptied-out / not-a-band all spawn uncontested rather than blocking the encounter.',
    },
  },

  // ── Rivals line (THR-731 PR 4) ─────────────────────────────────────────────
  {
    id: 'group-grudge-reaches-the-mortal-sheet',
    producerSystem: COMPANIES,
    consumerSystem: NARRATIVE,
    intent:
      'A company that has fought someone carries it visibly — the mortal sheet names the rival in prose, so blood between companies is legible without a trace viewer.',
    ulTerms: ['Company'],
    // The `hostile_to` edge existed and had faction-scale readers; this is its first
    // *group*-scale player-facing consumer. Extend, not add.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['hostile_to', 'rivals'],
      module: 'src/engine/agentDetail.ts',
    },
    // The writer moved in THR-1298 slice 5: `writeGrudge` left `bandOpposition.ts` for
    // the shared `grievance/grudgeEdge.ts` when the grievance lifecycle needed the same
    // edge. `bandOpposition.ts` stays a write site — it is still the caller that decides
    // a company engagement earns a grudge — but the `hostile_to` literal now lives in
    // the helper, which is why the declared site had to follow it.
    writeSites: [
      'src/engine/grievance/grudgeEdge.ts',
      'src/engine/groups/bandOpposition.ts',
    ],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/views/subjects/personRows.ts'],
    verifiedLive: {
      date: '2026-07-25',
      evidence:
        'Live CLI run, seed 42 medium: a company relocated into a Great Silverhold guild hall resolved encounter.confront_guild_falls against a colocated Arcane Circle defender band at t61 — company cohesion 0.54 → 0.70, band 0.70 → 0.46 — and the contest wrote mutual grudges, read straight off the graph: "The Watch of the Nameless Road -> The Errant Keys of The Arcane Circle since t61 (group_engagement)" and the reverse. agentDetail reads both edge directions off the group node and dedupes the mutual pair; OverviewTab renders it as one sentence with no numbers and no `since` tick. Locked by src/engine/groups/__tests__/bandDebugSurfaces.test.ts § "Company panel — Rivals" (7 tests: absent when no grudge, outgoing, incoming-only, mutual-dedupe, dangling-target drop, deterministic multi-rival order).',
    },
  },

  // ── Nudge Model WS0 (THR-773) ─────────────────────────────────────────────
  // First contract slice for two ⚪ UNAUDITED subsystems (Encounters & Dilemmas,
  // Spheres & Quintessence) — audit-on-touch. The full-subsystem audits stay open.
  {
    id: 'authored-nudge-hand-reaches-resolution',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A god may bend the odds of an attended encounter step with authored, essence-priced cards — the mechanical form of "the intervention shifted the odds, not the outcome". Without this read, an attended encounter offers the player nothing to do but watch.',
    ulTerms: ['Nudge', 'Encounter', 'UnifiedActionTemplate'],
    mechanism: {
      kind: 'function',
      symbols: ['collectNudgeModifiers', 'selectActiveRider', 'applyRider', 'buildNudgeHand'],
      module: 'src/engine/encounters/nudges.ts',
    },
    writeSites: ['src/types/unifiedAction.ts', 'src/data/nudge-constants.ts'],
    readSites: ['src/engine/unifiedActionResolution.ts', 'src/debug-bridge.ts'],
    // No `verifiedLive` yet: the read sites exist and are exercised by tests, but no
    // shipped template authors a `nudges[]` hand — WS1 owns authoring. Verifying LIVE
    // here would badge a path nothing travels (the THR-614 error class).
    deferralTicket: 'THR-774',
  },
  {
    id: 'quintessence-threshold-gates-candidacy-and-movement',
    producerSystem: QUINTESSENCE,
    consumerSystem: ENCOUNTERS,
    intent:
      'A mortal worn to nothing goes out of the story rather than grinding on unchanged — the previously missing consumer of the weakened/critical threshold states. Without it, quintessence loss has no behavioural consequence at all.',
    ulTerms: ['Quintessence', 'Broken (mortal state)'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['isBrokenMortal', 'brokenGateActive', 'computeBrokenDriftBonus', 'brokenSince'],
      module: 'src/engine/brokenState.ts',
    },
    writeSites: ['src/engine/phaseQuintessence.ts', 'src/engine/rekindleThread.ts'],
    readSites: [
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/encounterScoring.ts',
      'src/engine/phaseAscendantProgression.ts',
      // THR-1580: encounter growth damping and tier crossings (tier promotions).
      'src/engine/capabilityGrowth.ts',
    ],
    // Deliberately not LIVE: `BROKEN_GATE_ENABLED` ships false, so the candidacy
    // exclusion and drift pull are wired but inert until WS5's rebuild encounters
    // exist. The state derivation and erosion scaling ARE live. Badging this LIVE
    // today would claim behaviour the shipped flag suppresses.
    badgeOverride: {
      badge: 'PARTIAL',
      reason:
        'Read sites are wired and tested, but gated behind BROKEN_GATE_ENABLED = false until WS5 authors the rebuild encounters. Erosion scaling + brokenSince bookkeeping are live; candidacy exclusion + broken_drift are not.',
      deferralTicket: 'THR-778',
    },
    deferralTicket: 'THR-778',
  },
  // ── Dealt hands — the Repertoire fills the hand (THR-1247) ─────────────────
  {
    id: 'repertoire-deals-into-encounter-hand',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A hand reads as *this god's* hand in any scene: the encounter authors only the cards it alone could offer, and the god's own Repertoire supplies the rest. Without this read, an encounter can only ever show the cards its author happened to write, and the repertoire progression the player earned stays invisible in play.",
    ulTerms: ['Nudge', 'Encounter', 'UnifiedActionTemplate'],
    mechanism: {
      kind: 'function',
      symbols: ['dealHand', 'mintDealtNudge', 'composeDealtStep', 'composeDealtStepFromState'],
      module: 'src/engine/encounters/dealHand.ts',
    },
    writeSites: [
      'src/data/nudge-card-library.ts',
      'src/data/nudge-constants.ts',
      'src/types/unifiedAction.ts',
    ],
    // Both read sites are load-bearing and neither is redundant. The adapter
    // composes what the player *sees*; resolution re-derives the same fill
    // because it never receives that hand — it rebuilds its step from the
    // template, and every mechanics reader then resolves committed ids against
    // that list. Adapter-only composition would ship a card that renders,
    // prices and charges and then contributes nothing, which is why the
    // resolution site is named here as a contract rather than left implicit.
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/views/stage/buildNudgePhaseModel.ts',
      'src/debug-bridge.ts',
    ],
    // LIVE since THR-1254. The `badgeOverride` is deleted rather than reworded,
    // because the single condition it named is now false — see `verifiedLive`.
    verifiedLive: {
      date: '2026-08-26',
      evidence:
        "THR-1254. The override this replaces named exactly one outstanding condition — \"no shipped encounter declares `ActionStep.deal` yet, so the deal never runs in a real playthrough\" — and `The Unfinished Rite` (`encounter.delve.the_unfinished_rite`) is that encounter: a registered, contract-clean template whose step 0 authors two specials and declares `deal: { count: 4, tags: ['insight','lore'] }`. Not a fixture and not the golden exemplar (which is registered in no pool and so can never prove Stage 4): it sits in both catalog arrays, and `npm run check:encounter-live -- encounter.delve.the_unfinished_rite` returns `proved`, having spawned it on the ascendant in a seeded world, committed a hand and ticked to resolution. Non-vacuous by `src/data/encounters/__tests__/the-unfinished-rite.test.ts` § *the composed hand*, which composes the SHIPPED template's step against a repertoire built by `buildRepertoire` from a real sphere identity — deliberately not a fixture holding the whole library, which would have asserted the fixture rather than the dealer — and pins that the dealer contributed on top of the specials (`report.dealt.length > 0`, composed > authored, both specials surviving, size inside DEAL_HAND_MIN..MAX) and that two composes of the same input agree, which is the zero-PRNG guarantee the resolution read site depends on. Measured across three sphere identities the same step composes three different six-card hands — darkness/order draws Follow The Book, Hide The Deed, Open The Ledger; light/life draws Show The Obvious, Ease The Suffering, Buy The Floor; force/matter draws Throw Full Weight, Find What Remains — with the two specials constant and at least one ungated common in each, which is the contract's intent line demonstrated rather than asserted. Both specials are things the dealer structurally cannot mint: `rite.loosen_their_nerve` binds `opposes: 'rival'` to a cast key only this scene declares, and `rite.kindle_heresy` grants `axiological_mark_apply` with `reach: 'veil'`, the reach-scoped case the authoring spec § 3b names. The compiler gap found on the way is part of this verification: `encounterPackageViolations` restated the whole-hand rules and was blind to `deal`, so the only sanctioned authoring path rejected every composed encounter while the shipped gate passed it; it now delegates to `checkComposedHand`.",
    },
  },
  // ── A raw entry's deal reaches the shipped template (THR-1634) ─────────────
  // The failure this row exists to make impossible: `encounter-content.ts`
  // builds every ActionStep field by field, so a `deal` authored on one of its
  // entries was dropped silently (the THR-838 allowlist trap) — and nine of the
  // ten most-fired templates live in that file.
  {
    id: 'raw-entry-deal-reaches-template',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A deal declared on a legacy encounter entry arrives on the shipped step, so the everyday encounters the player meets most can offer the god's own hand, not only the handful of direct-authored templates.",
    ulTerms: ['Nudge', 'Encounter', 'UnifiedActionTemplate'],
    mechanism: {
      kind: 'function',
      symbols: ['toUnifiedTemplate', 'composeDealtStepFromState'],
      module: 'src/data/encounter-content.ts',
    },
    writeSites: ['src/data/encounter-content.ts'],
    readSites: [
      'src/engine/encounters/dealHand.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/engine/views/stage/buildNudgePhaseModel.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        "THR-1634 S1. `src/data/__tests__/firedTemplateCompletion.test.ts` reads the shipped `encounter.barter_supplies` through `getUnifiedTemplateById` and finds both declarations on its steps, and finds none on `encounter.mend_equipment`, which declares none. In a browser on local dev at 1920×1080, `?view=game&seeded&size=medium&spawn=encounter.barter_with_travelers` opened the stage with a four-card hand, every card marked \"From your repertoire\". Dealing is pure: `readers/reach.ts 42,99 200` printed byte-identical output with the passthrough on and off, and `readers/attended.ts 42,99 150` gave the same 1,542 firing rows, outcomes included.",
    },
  },
  // ── Nudge card dispatch → host systems (THR-885) ───────────────────────────
  // The god's hand is the activation surface several idle systems were missing.
  // Each row is a card→system write; all three are wired and tested but not yet
  // LIVE, because no shipped card authors a grant — content lands under THR-883.
  {
    id: 'nudge-card-grants-dispatch-to-host-systems',
    producerSystem: ENCOUNTERS,
    consumerSystem: AMBITIONS,
    intent:
      'A card that says it changed the world actually changes it, through the system that owns that change — so the fiction the player is shown and the state the world holds cannot disagree.',
    ulTerms: ['Nudge', 'Ambition'],
    mechanism: {
      kind: 'function',
      symbols: ['dispatchNudgeCommitments', 'collectNudgeGrants', 'assignAmbitionToActor'],
      module: 'src/engine/encounters/nudgeDispatch.ts',
    },
    writeSites: ['src/engine/phases/phaseAutonomousAftermath.ts'],
    // THR-1672: `spell_grant` dispatches to the grant seam (`applyTeachSpell` → `grantSpell`).
    readSites: ['src/engine/encounterAftermath.ts', 'src/engine/ambitionAssignment.ts', 'src/engine/ascendantExpression.ts', 'src/engine/spellGrant.ts'],
    // Card grants ride the existing `EncounterAftermathReactionEffect` vocabulary and
    // are applied by the existing applier, so `emit_omen` / `remove_condition` /
    // `spawn_artifact` / `hidden_mark` / `favor_creation` needed no new path at all.
    // `assign_ambition` is the one genuinely new kind: reactive ambition templates had
    // no assignment path outside `ambitionTick` (THR-812 / THR-726), which is why the
    // shared `assignAmbitionToActor` helper was extracted from the three in-phase copies.
    //
    // Corrected THR-1179: this comment read "no shipped card authors `grants`, so
    // nothing travels this path yet" until 2026-08-19, by which point
    // `slice.pass.deep_rest` in `vertical-slice.ts` did author them — the claim had
    // been false for some time and nothing could catch it, since a stale *comment*
    // is exactly the kind of drift the freshness gates do not read. Content coverage
    // is still thin (one authored grant across the shipped set), so the row stays
    // un-LIVE rather than jumping to a badge one template cannot carry.
    //
    // The grant-liveness gate (`validateNudgeGrantRefs`) is what stops an authored
    // card from naming content nobody built.
    deferralTicket: 'THR-883',
  },
  {
    id: 'compulsion-card-plants-agent-decision-bias',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A god can steer one mortal without seizing them: the card plants an urge, and that mortal\'s own next decision leans toward it — you steered them, they still chose.',
    ulTerms: ['Nudge', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['derivePlantedCompulsionEncounterBias', 'phasePlantedCompulsionDecay'],
      module: 'src/engine/plantedCompulsion.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/phaseAgentDecision.ts'],
    // The sixth of THR-885's dispatch hooks, and the only one that needed a design
    // call before it could be wired (THR-886). Its apparent host, `buildCompulsionEvent`,
    // takes the decision pipeline's `ScoredCandidate[]` — a list that exists only
    // mid-`phaseAgentDecision`, which aftermath cannot obtain. Christian ruled
    // 2026-08-09 that the card plants a *weight*, not a candidate menu, and a weight
    // IS available at the aftermath seam: `plant_compulsion` writes a per-agent
    // `PlantedCompulsion`, and `phaseAgentDecision` folds it into the same
    // `combinedBias` the omen path already feeds. `premonitionCompulsion` is untouched.
    //
    // Per-agent where the omen bias is per-hex — the two carriers stay separate
    // because that difference is the card ("steer them, not the world").
    //
    // Not LIVE: no shipped card authors `grants` yet, so nothing travels this path
    // until content lands under THR-883 — the same reason the three THR-885 rows
    // above carry the deferral. Badging it LIVE would be the THR-614 error class.
    deferralTicket: 'THR-883',
  },
  {
    id: 'relocation-intent-steers-agent-movement',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'An ending that says someone left actually sends them — and the leaving is a journey the player can watch, not a body appearing elsewhere.',
    ulTerms: ['Encounter', 'Agent'],
    mechanism: {
      kind: 'function',
      symbols: [
        'computeRelocationIntentBonus',
        'resolveRelocationIntentForAgent',
        'setRelocationIntent',
      ],
      module: 'src/engine/relocationIntent.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/encounterScoring.ts', 'src/engine/phaseAgentDecision.ts'],
    // THR-1142, the first primitive of the consequence-palette expansion. Before it,
    // no aftermath effect could move anyone, so every ending that narrated a departure
    // backed its chip with nothing — the defect class the THR-1141 Law 56 census
    // measured ("Maret Departs", "East Is Theirs", "He Left First").
    //
    // The contract's load-bearing clause is that the write is an *intent*, not a
    // position: `agent_relocation` (travel mode) stores a `relocationIntent` property
    // and moves no one. `encounterScoring` reads it as one additive term on the
    // candidate score — the same channel and the same `W / (1 + hexDistance)` shape as
    // `computeConvergenceBonus` — and `phaseAgentDecision` retires the intent on
    // arrival or expiry. That is what makes "no second movement path" a fact about
    // the code rather than an intention: nothing here calls into movement at all.
    //
    // LIVE, unlike the THR-885 grant rows above: the healer encounter's
    // `healer_departs` ending authors the effect in this same PR, so the path carries
    // real traffic on a shipped template rather than waiting on content.
    //
    // Known limitation, measured rather than predicted (THR-1148): because the pull
    // attaches to encounter *candidates*, it steers reliably toward a destination that
    // has one (0.0101 → 0.6985; agent closed 26 → 20 hexes in 60 ticks, seed 42) and
    // only weakly toward an empty one. Documented at both the module header and the
    // wiring-guide row; the design question is the ticket's, not this row's.
  },
  {
    id: 'location-condition-taxes-movement-and-gates-templates',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A place can be in a state — a pass shut for the season, a town under a plague scare — and that state is something other systems act on, not scenery.',
    ulTerms: ['Encounter', 'Condition', 'Location'],
    mechanism: {
      kind: 'function',
      symbols: [
        // Write side — the aftermath branch that puts the edge on a place.
        'isLocationCarrier',
        // Read side — the movement tax and the gating context.
        'LOCATION_CONDITION_MOVEMENT_TAX',
        'buildLocationTargetContext',
        // THR-1175 — the third reader, and the only one a *player* meets.
        'LocationProfileModal',
        // THR-1475 — the fourth reader, and the second a player meets: the words
        // layer. `conditionEffectLine` turns the tax into a sentence on the hover
        // and the sheet ("Travel through here costs far more."), which is what
        // makes the state legible rather than merely consumed.
        'conditionEffectLine',
        // THR-1483 — the fifth reader, and the one that closed this row's measured
        // gap. `LOCATION_CONDITION_STEP_MODIFIER` is the movement tax's sibling for
        // the other half of the question: not what a place costs to reach but what
        // it costs to work in. `collectLocationConditionContributions` walks the
        // location's own `has_trait` edges, resolving up one position tier so a
        // Place feels its enclosing Location's conditions.
        'LOCATION_CONDITION_STEP_MODIFIER',
        'collectLocationConditionContributions',
        // THR-790 — the second writer, and the first from the world's own state: the
        // minting phase puts four more definitions under the same prefix and the same
        // two tables, so every reader above picks them up unchanged. THR-1528 adds a
        // fifth, *Blood-soaked*, minted from battle records, with a movement-tax row
        // (people go around a battlefield) and no step row.
        'phaseLocationTraits',
      ],
      module: 'src/data/condition-trait-content.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts', 'src/engine/phaseLocationTraits.ts'],
    readSites: [
      'src/engine/movementCost.ts',
      'src/engine/targetContextBuilders.ts',
      // THR-1475 — the words layer. Reads `LOCATION_CONDITION_MOVEMENT_TAX` to say
      // what a place's condition does, for the two surfaces that name it (the
      // registry tooltip and `AttachmentDetailView`), both through
      // `resolveConditionEffectLine` so neither can drift from the other.
      //
      // **It also measured this row's gating half and found it empty.** The
      // `buildLocationTargetContext` reader above is live as plumbing — a location
      // target's condition edges do reach `requiredTargetTraits` — but *no shipped
      // template gates on a location condition*: every `requiredTargetTraits` in
      // the corpus names a `trait.reputation.*` trait. So three of the seven
      // location conditions (`under_watch`, `standing_welcome`, `tended_shrine`)
      // had no live reader at all, and were listed in
      // `CONDITION_IDS_WITHOUT_EFFECT` rather than given an invented effect line.
      // That is precisely the hollowness this row exists to prevent, caught by the
      // row's own logic one layer further out.
      //
      // **THR-1483 closed it, and not through the gating half.** Two of the three
      // got a genuinely new substrate — the step modifier listed above — because a
      // gate is eligibility and what these conditions describe is difficulty; the
      // third (`standing_welcome`) was deleted, its read-tolerance window having
      // lapsed with zero writers. `CONDITION_IDS_WITHOUT_EFFECT` is now empty. The
      // gating symbol stays listed because the plumbing is real and a
      // location-gated template remains authorable — it is simply not the shape
      // these two conditions wanted.
      'src/engine/aftermathWords.ts',
      // THR-1483 — the step-resolution reader. Sits beside the terrain and faction
      // terms that already read the same `locationId`, so a location condition
      // reaches the roll through the one channel every other contextual modifier
      // uses and surfaces its own named factor line by construction.
      'src/engine/resolutionModifiers.ts',
      // THR-1175 — named late, and named because a ticket leaned on it. This row
      // has always had three readers; it listed the two engine ones because those
      // were the two THR-1143 *built*. The profile modal reads a place's condition
      // edges generically (any `has_trait` whose definition carries
      // `subcategory: 'condition'`), so it picked up every location condition for
      // free and went unrecorded for exactly that reason.
      //
      // It stops being incidental with `standing_welcome`, the first location
      // condition that is *earned* rather than inflicted: it carries no movement
      // tax by design, and until THR-1182 authors the return encounter it gates
      // nothing either — so the modal is the only thing standing between it and
      // the hollowness this row exists to prevent. A row that omitted it would
      // read as "this condition has no consumer" to the next auditor, which is the
      // opposite of true and would invite deleting a live payoff.
      'src/engine/views/subjects/placeRows.ts',
    ],
    // THR-1143, the second primitive of the consequence-palette expansion. The row
    // exists because the *write* was the easy half and the readers are the contract:
    // a condition on a place that nothing consumes is UI Law 56's hollowness one
    // level down, at world scope.
    //
    // Two readers, deliberately of different kinds. `computeEdgeCost` multiplies the
    // cost of entering the place by the condition's entry in the tax map — new work.
    // `buildLocationTargetContext` already read a location's `has_trait` edges into
    // `traitIds`, so `requiredTargetTraits` gating against places was live and simply
    // had no content to match — this ticket verified and pinned it rather than
    // building it, which is why the test falsifies in *both* directions (eligible
    // with the condition, ineligible once it expires); a gate that only ever passes
    // is not a gate.
    //
    // The load-bearing clause is that both readers key on the `has_trait` edge itself
    // rather than caching a derived flag. That is what makes expiry free: when
    // `decayConditions` removes the edge the tax lifts and the gate closes in the same
    // tick, with no second lifecycle to keep in step — the THR-761 lesson applied to a
    // new carrier rather than re-learned.
    //
    // Deliberately NOT a reader: encounter-type bias. That stays the omen system's
    // job; an ending wanting ambient bias emits an omen alongside. Two bias channels
    // would drift, and the omen path already carries that meaning.
    //
    // Scope note: hex-*coordinate* targeting (`buildHexTargetContext`) takes no graph
    // and hardcodes `traitIds: []`, so it does not gate on conditions. Location,
    // settlement and waypoint *nodes* do. Named here so the boundary is a recorded
    // decision rather than a gap someone later reads as a bug.
  },
  {
    id: 'membership-change-writes-rank-and-faction-rank-gate-reads-it',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'An ending can make someone a member of a faction, or move them up inside it — and a later scene can require the rank it gave them.',
    ulTerms: ['Encounter', 'Faction', 'Prerequisite'],
    mechanism: {
      kind: 'function',
      symbols: [
        // Write side — the three membership ops and the id resolution they share.
        'joinFaction',
        'leaveFaction',
        'adjustMemberRank',
        'resolveFactionNodeId',
        // Read side — the predicate that gates on what was written.
        'buildPredicateContext',
        'FACTION_RANK_MAX',
      ],
      module: 'src/engine/factionMembership.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/effects/effectPredicates.ts'],
    // THR-1144, the third primitive of the consequence-palette expansion. The row
    // exists for the same reason THR-1143's does: the write was the easy half.
    //
    // The reader here was not merely missing, it was *present and dead*.
    // `buildPredicateContext` read `agentNode.properties.factionRank`, a node
    // property no engine path writes, so `ctx.factionRank` was permanently 0 and
    // every `faction_rank:` predicate permanently false. THR-805 found that and
    // declined to build guild-tier gating on it. Shipping `rank_delta` without
    // reviving the reader would have written a number nothing could ever ask about
    // — UI Law 56's hollowness at world scope, which is why the reader is in this
    // ticket's scope rather than a follow-up.
    //
    // Two halves to the revival, and both are load-bearing. The context builder now
    // reads the highest `rank` across the agent's `member_of` edges — where rank has
    // always actually lived, and what `tierPromotion` and the join/promotion outcomes
    // write. And the predicate parses a *float*: `MemberOfEdgeProperties.rank`
    // declares its scale as 0 (recruit) → 1 (leader), so `parseInt` left authors
    // exactly two usable thresholds on a continuous axis. `parseFloat('2')` is still
    // 2 and no predicate had ever been authored against a dead gate, so nothing
    // changed meaning.
    //
    // The test falsifies in *both* directions on purpose: reverting the context
    // builder leaves the "below-rank agent is blocked" arm green and turns the
    // "at-rank agent is admitted" arm red. A gate that never fires passes every
    // negative-only test, which is precisely how this one stayed dead.
    //
    // `resolveFactionNodeId` is in the mechanism because the contract is unusable
    // without it: content names the faction *definition* (`'mercenary_company'`)
    // while `factionSeeding` keys nodes `faction_def_<definitionId><chapterSuffix>`.
    //
    // Deliberately NOT rerouted here: `faction_reputation_gain`, which carries the
    // same `factionId` field and the same mismatch, and is therefore dead across the
    // whole authored corpus. Filed as THR-1150 rather than changed inside an
    // unrelated PR — a recorded boundary, not an oversight.
    //
    // THR-1150 closed that boundary on 2026-08-17: the resolution moved out of these
    // three ops' bodies into a bind pass that covers every faction-carrying effect
    // kind. See `authored-faction-ids-resolve-to-seeded-faction-nodes` below. These
    // ops still resolve internally — the two are idempotent, exact-node-id-first.
  },
  {
    id: 'authored-faction-ids-resolve-to-seeded-faction-nodes',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'When an ending says it changed your standing with a guild, your standing with that guild actually changes.',
    ulTerms: ['Encounter', 'Faction'],
    mechanism: {
      kind: 'function',
      symbols: [
        // The bind pass that rewrites an authored definition id to a node id, and
        // the table of which fields on which kinds carry one.
        'bindFactionDefinitionIds',
        'resolveFactionNodeId',
        // The consumer whose match was the dead one.
        'applyFactionReputationGain',
      ],
      module: 'src/engine/encounterAftermath.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/factionReputation.ts'],
    verifiedLive: {
      date: '2026-08-17',
      evidence:
        "THR-1150. `applyFactionReputationGain` matched memberships with `e.target === factionId`, a faction NODE id, while every authored `faction_reputation_gain` passes a DEFINITION id ('mercenary_company', 'temple_of_spheres', 'underking_court', 'rangers_brotherhood', 'lorekeepers_covenant'). `factionSeeding` keys the node `faction_def_<definitionId><chapterSuffix>`, so the authored id matched no node and no edge target: every faction-standing consequence in the shipped game was a no-op. Both halves are now proven against a real `initializeGameState(seed 42, medium)` world rather than a fixture — `src/engine/__tests__/factionReputationSeededWorld.test.ts` asserts the seeded node id contains the definition id AND that the definition id resolves to no node, then fires the effect with the authored value and reads the reputation move off the seeded edge. Falsified at 1-of-3 red with the fix reverted; the two arms that stay green are the deliberate controls (the premise assertion, and the already-tracing faction_not_found path). Resolution is widening-only by `resolveFactionNodeId`'s exact-node-id-first order, so the three pre-existing node-id callers (`processFactionEncounterReputation`, `factionOutcome`, `chosenFactionPowers`) resolve to themselves — pinned by the 'explicit faction node id still works' arm in `aftermathFactionDefinitionId.test.ts`, 4-of-6 red without the fix. The second half is the trace: the `newRank === 'none'` sentinel used to `break` SILENTLY, which is why a corpus-wide dead effect survived to be found by an unrelated ticket. It now emits `encounter_aftermath_effect` with `failReason: 'not_a_member' | 'faction_not_found'`, and `faction_reputation_gain` was added to `EncounterAftermathEffectTrace.effectKind` so all four traces in the arm emit unlaundered — the cast ratchet (THR-1065) fell 110 → 107. Corpus pinned by `src/testing/__tests__/factionEffectIds.lint.test.ts`, which deep-walks UNIFIED_ACTION_TEMPLATES for all eight faction-carrying effect kinds and fails on any id naming no FACTION_DEFINITIONS entry — with a population guard, since a `<=` over an empty walk is the vacuous pass this lint exists to avoid.",
    },
    // THR-1632: a world now seeds one Temple congregation per culture, all sharing the
    // `temple_of_spheres` definition id. Preserved, not changed: `resolveFactionNodeId`
    // prefers the actor's own congregation, pinned on a generated world by
    // `worldScenario.test.ts` ('lands a Temple reputation effect on the actor's own
    // congregation').
    // The bind pass covers all seven kinds carrying a faction id, not only the one
    // that was measurably dead: `faction_reputation_gain`, `faction_dissolve`,
    // `signature_warhost`, `faction_absorb`, `faction_declare_war`,
    // `faction_force_peace`, `faction_splinter`. The other six have no authored
    // definition ids today, so this is prevention rather than repair for them — but
    // the trap is identical and the cost is one table row each. `membership_change`
    // is deliberately absent from the table: its three ops resolve internally
    // (THR-1144), so binding it here would do the same work twice.
  },
  {
    id: 'reward-draw-shares-one-seeded-draw-with-the-step-route',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A specific ending can hand out a random matching prize — and it draws it exactly the way the step route does, so the two can never pay out differently.',
    ulTerms: ['Encounter', 'Attachment', 'Outcome Band'],
    mechanism: {
      kind: 'function',
      symbols: [
        // The one draw path both routes call.
        'drawSeededReward',
        'mapActionOutcomeToRewardOutcome',
        // The category/tag predicate the authoring-time gate reuses verbatim.
        'rewardCategoryNodeQuery',
        'rewardCandidateMatchesTags',
        // THR-1487: the projection onto the shared content query. Both the runtime and
        // the gate now go through it, which is what closes the asymmetry noted below —
        // the two routes shared a draw and did not share a gate.
        'toContentQuery',
      ],
      module: 'src/engine/rewardPool.ts',
    },
    writeSites: [
      'src/engine/encounterAftermath.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    readSites: ['src/engine/nudgeGrantLiveness.ts'],
    // THR-1146, the fourth primitive of the consequence-palette expansion.
    //
    // The contract worth recording is not "an effect grants an item" — it is that
    // there is exactly **one** seeded draw in the codebase and two callers of it.
    // The obvious build was to copy the twenty lines out of `resolveUnifiedReward`
    // into a new dispatcher case; that produces two draws which agree on the day
    // they are written and diverge the first time either tier curve is tuned, with
    // nothing to notice. So the step route was moved onto `drawSeededReward` in the
    // same commit, and identity is a property of the code rather than a claim a
    // test has to keep re-checking.
    //
    // The test still asserts it, because the property is what the structure is for:
    // the dispatcher's drawn template is compared against a direct call with the
    // same seed key, and a *different* key is shown to draw differently — otherwise
    // "identical" would be satisfied by a draw that ignored its seed. Falsified by
    // perturbing the dispatcher's seed key: the identity arm goes red, alone.
    //
    // `readSites` is the authoring-time gate, and it is a real cross-boundary read
    // rather than bookkeeping. `validateRewardDrawPools` answers "would this recipe
    // draw anything?" by calling the engine's own category mapping and tag
    // predicate over the seed catalogs. A gate that reimplemented that mapping
    // would drift from the runtime it guards, which is the exact failure it exists
    // to prevent (THR-844: 66 dead references nobody saw for months, because a dead
    // reference costs nothing at runtime).
    //
    // Known and deliberate limit: the gate is band-agnostic. `assembleRewardPool`
    // additionally weights by the outcome's tier curve, so a recipe matching only
    // tier-4 items really is empty at `critical_failure` — but the band is not
    // knowable at authoring time, and the question worth gating is the one that is.
    // The runtime `aftermath_reward_draw_empty` trace covers the rest.
    //
    // Also deliberate: `resolveUnifiedReward` now passes a `recipientId`, where it
    // previously passed none. That feeds only the companion cap/unique filters
    // (THR-1096), which the orchestrator route has always passed and this one never
    // did — so companion category weights were silently unreachable from step
    // metadata. Verified inert on the shipped corpus before the change: no content
    // sets a `companion` weight in a step `rewardPool`.
    //
    // THR-1487 closed the gate half of this contract, and the measurement is the
    // reason to record it here rather than in a changelog line: the gate walked only
    // the `reward_draw` aftermath effect, which is **1 recipe in the shipped corpus**,
    // while `ActionStepOutcomeMetadata.rewardPool` carries **481**. So a contract whose
    // whole point is "the two routes cannot pay out differently" was gated on 0.2% of
    // what it covers, and reported the corpus clean. `validateContentQueries` now walks
    // both routes through `allTemplateRewardRecipes`, and it surfaced sixteen step-route
    // recipes that promise a prize and draw nothing — grandfathered in
    // `CONTENT_QUERY_RETROFIT_PENDING`, tracked for repair by THR-1496.
    //
    // THR-1496 repaired all sixteen, so the ratchet reached zero and was deleted along
    // with the `grandfathered` arm of `RewardDrawPoolReport`: the gate is now simply
    // fatal on both routes, with nothing set aside. It also closed a second hole the
    // empty-pool question cannot see — a `categoryWeights` key that is not an
    // `AttachmentCategory` (`mastery`, `tomes_scrolls`) contributes no candidates and no
    // weight, so the recipe pays out less than it declares while the pool stays non-empty
    // via its other categories. Nine sites shipped that way and only four were visible
    // here; `contentQueryGate.test.ts` now asserts the key set directly.
  },
  {
    id: 'nudge-card-cost-channels-detection-and-doom',
    producerSystem: ENCOUNTERS,
    consumerSystem: QUINTESSENCE,
    intent:
      'A card can be cheap in essence and expensive somewhere else — visibility to rivals, or the doom clock — so the price of divine help is not always the same currency.',
    ulTerms: ['Nudge', 'Detection Pressure', 'Doom Clock'],
    mechanism: {
      kind: 'function',
      symbols: ['collectNudgeCostChannels', 'applyRawDetectionDelta', 'accelerateDoomClock'],
      module: 'src/engine/encounters/nudgeDispatch.ts',
    },
    writeSites: ['src/engine/phases/phaseAutonomousAftermath.ts'],
    readSites: [
      'src/engine/encounters/detectionPressure.ts',
      'src/engine/doomClock.ts',
    ],
    // `applyRawDetectionDelta` is a signed entry point added to the detection module
    // itself, not a parallel writer: every prior writer priced by `EncounterChoiceCost`
    // band, which can only *raise* pressure, so The Veil (help given unwitnessed) had
    // no channel to write through. Both entry points share the module's clamp.
    deferralTicket: 'THR-883',
  },
  {
    id: 'authored-quintessence-shift',
    producerSystem: ENCOUNTERS,
    consumerSystem: QUINTESSENCE,
    intent:
      'An encounter can finally author an existential price — what the trial cost a mortal in spirit rather than in coin or reputation.',
    ulTerms: ['Quintessence', 'Aftermath'],
    mechanism: {
      kind: 'function',
      symbols: ['quintessence_shift', 'pendingQuintessenceEvents'],
      module: 'src/engine/encounterAftermath.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: ['src/engine/phaseQuintessence.ts'],
    // THR-1082. The engine has moved quintessence since TB-075 but only ever
    // *itself* — overchannel, encounter failure, doom — so a scene that should
    // have shaken someone had to spend a reputation delta as a stand-in. The
    // applier deliberately does no arithmetic: it queues the same
    // `QuintessenceEvent` shape every other producer queues, so clamping,
    // dissolution and loss-prevention stay in `phaseQuintessence` and an
    // encounter cannot invent a second set of rules for one quantity. Because
    // `StepNudge.grants` reuses this effect union (THR-885), cards inherit it.
  },
  {
    id: 'nudge-hand-runtime-filters-and-sphere-discount',
    producerSystem: QUINTESSENCE,
    consumerSystem: ENCOUNTERS,
    intent:
      'The hand the player is dealt reflects the world as it actually is — group cards only in groups, favor calls only when a favor is owed — and a sphere the god is aligned to makes its own work cheaper.',
    ulTerms: ['Nudge', 'Sphere', 'Essence'],
    mechanism: {
      kind: 'function',
      symbols: ['buildNudgeHand', 'effectiveNudgeCost', 'totalNudgeCost'],
      module: 'src/engine/encounters/nudges.ts',
    },
    writeSites: ['src/types/unifiedAction.ts', 'src/data/nudge-constants.ts'],
    readSites: [
      'src/engine/views/stage/buildNudgePhaseModel.ts',
      'src/engine/meetingEncounter.ts',
    ],
    // `effectiveNudgeCost` is shared by the affordability check and the deduction on
    // purpose: quoting a discounted card and charging the authored price (or the
    // reverse) is the one bug a discount feature reliably ships with.
    deferralTicket: 'THR-883',
  },

  // ── Meet The First trait seeds (THR-872) ──────────────────────────────────
  {
    id: 'meeting-trait-seeds-land-as-narrative-descriptors',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'The choices you made while meeting your First stay visible in who they are — the descriptors the meeting authored read back on their character sheet and in their backstory, instead of every First being described in the same default words.',
    ulTerms: ['Meet The First', 'Bond Reception'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['narrativeDescriptors'],
      module: 'src/engine/meetingEncounter.ts',
    },
    writeSites: ['src/engine/meetingEncounter.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/profileGenerator.ts'],
    // This row exists because the contract shipped LEAKED for its whole life and
    // nothing noticed: four producers (legacy dilemmas, enriched dilemmas, spark
    // visions, bond reception) wrote `MeetingEncounterResult.traitSeeds` and
    // `createAgentFromMeeting` never read it, so every descriptor was discarded
    // at the graph boundary. The seeds are free-text description, NOT trait refs
    // — they must never reach `resolveTraitPredicate` or `validateTraitRefs`,
    // which is why `agentDetail` keeps them in a list separate from
    // `getAgentTraitNames`.
    verifiedLive: {
      date: '2026-07-31',
      evidence:
        'src/engine/__tests__/meetingTraitSeedLanding.test.ts enumerates the authored population from all four catalogs (each asserted non-empty individually, so the sweep cannot pass vacuously), lands it through createAgentFromMeeting, and asserts zero unconsumed values. Reader pinned on both sides: getAgentInfoCard(…, "intimate").allTraits contains the humanized descriptor, and generateBackstory fills the {trait} slot from it instead of the hardcoded "resolute" fallback that previously covered every freshly-created First.',
    },
  },

  // ── Hunger resonance shapes the meeting deal (THR-1213) ───────────────────
  {
    id: 'hunger-resonance-weighs-the-meeting-deal',
    producerSystem: PROGRESSION,
    consumerSystem: ENCOUNTERS,
    intent:
      'The Hunger you chose in remembrance decides which formative tests your First is put through — the god you said you were shows up in what the world asks of them, instead of only in how the prose is framed.',
    ulTerms: ['Hunger', 'Meet The First', 'Ascendant Lens'],
    mechanism: {
      kind: 'function',
      symbols: ['buildLensFromIdentity', 'scoreDilemmaResonance', 'selectDilemmasScored'],
      module: 'src/engine/meetingEncounter.ts',
    },
    writeSites: ['src/engine/ascendantLens.ts', 'src/engine/meetingEncounter.ts'],
    readSites: [
      'src/components/MeetTheFirst/MeetTheFirstFlow.tsx',
    ],
    // This row replaces a contract that was LEAKED for the whole life of the
    // feature and never audited, because it was never written down: the dilemma
    // library's `resonance.hungerResonance` held bare hunger *ids*, the reader
    // compared them against theme *tags*, and the weight fired zero times across
    // all 167 shipped dilemmas for every god (THR-1158). The field, its reader
    // module (`engine/dilemmaSelection.ts`) and the fixtures asserting the dead
    // vocabulary are all deleted with it — a green test on a dead contract is
    // the pathology this map exists to kill. The replacement compares one tag
    // space to itself: `emotionalRegister ∩ hunger.dilemmaResonanceTags`.
    verifiedLive: {
      date: '2026-08-28',
      evidence:
        'src/engine/__tests__/hungerResonanceGate.test.ts runs the shipped 167-dilemma library through the live `selectDilemmas` for all 12 hungers, guarding population-non-empty first so the sweep cannot pass vacuously, and asserts at least one hunger deals differently from the no-lens deal at the same seed — AND fewer than all 12 do, which is what distinguishes resonance from PRNG stream drift (the draw count is lens-independent by construction). Its coverage assertion is **blocking** as of the slice-4 content pass: every hunger must resonate with at least HUNGER_RESONANCE_MIN_COVERAGE=6 dilemmas. Measured after the pass — all 167 dilemmas carry a register, coverage gather=59, witness=58, reclaim=26, reshape=40, preserve=65, kindle=20, sever=8, bind=26, wander=32, consume=18, haunt=37, illuminate=50; 4 of 12 hungers (gather, reclaim, bind, illuminate) deal differently from the no-lens baseline at seed 42. Falsified both ways rather than asserted: drifting one hunger\'s dilemmaResonanceTags out of the dilemma vocabulary turns the gate red naming that hunger (haunt=0), and reverting the library to its pre-pass state turns it red at 11/12 below the floor. Reader pinned at the surface too: src/components/MeetTheFirst/__tests__/hungerShapesTheDeal.test.tsx renders the real TestingBeat on the real deal and asserts two identities differing only in `hungerId` put different authored prose in the DOM.',
    },
  },

  // ── The Repertoire (THR-887) ──────────────────────────────────────────────
  {
    id: 'milestone-grants-unlock-repertoire-cards',
    producerSystem: PROGRESSION,
    consumerSystem: ENCOUNTERS,
    intent:
      'Earning something as a god changes what you can play as a god — a milestone hands you a new way to use a power you already had, not a bigger number on the one you have.',
    ulTerms: ['Nudge', 'Ascendant Beat'],
    mechanism: {
      kind: 'function',
      symbols: ['buildRepertoire', 'isMemberUnlocked', 'memberAccess'],
      module: 'src/engine/nudgeCardRepertoire.ts',
    },
    writeSites: ['src/engine/views/stage/buildNudgePhaseModel.ts'],
    readSites: ['src/engine/encounters/nudges.ts'],
    // Milestone card unlocks read `GameState.unlockedActionIds` — the set
    // `unlock_action` already writes and `StepNudge.requiredUnlock` already
    // reads. One grant ledger, deliberately: a second one would be a parallel
    // path to a place that already has an owner.
    //
    // The `god_trait` unlock kind is live and currently resolves to nothing,
    // because god-earned traits do not exist until THR-791 lands. That is the
    // stub, and it is exercised by test rather than left commented out.
  },
  {
    id: 'essence-earned-unlocks-attunement-cards',
    producerSystem: QUINTESSENCE,
    consumerSystem: ENCOUNTERS,
    intent:
      'Working a sphere teaches you its deeper tricks: essence drawn through a sphere over a lifetime widens what that sphere deals you, so a god who actually uses their power ends the run holding more of it than a god who hoarded.',
    ulTerms: ['Nudge', 'Sphere', 'Essence'],
    mechanism: {
      kind: 'state-field',
      symbols: ['essenceEarnedBySphere'],
      module: 'src/engine/essenceEarned.ts',
    },
    // The write is the phase-merge seam, not a grant site: `applyEssenceEarned`
    // is the only place the field is assigned, and `runInlinePhase`
    // (`orchestrator.ts`) plus `runRegisteredPhases` (`phaseRegistry.ts`) are the
    // two funnels that call it. Every essence grant in the economy passes through
    // one of those on its way into state, which is what makes the counter total
    // over a producer set that keeps growing — six sites at time of writing, and
    // the plan named three. The funnels are call sites, not write sites; naming
    // them here would report the field as absent from both, since neither
    // mentions it.
    writeSites: ['src/engine/essenceEarned.ts'],
    readSites: [
      'src/engine/nudgeCardRepertoire.ts',
      'src/engine/views/stage/buildNudgePhaseModel.ts',
    ],
    // The production read is `isMemberUnlocked`'s `sphere_attunement` case, which
    // `buildNudgePhaseModel` reaches by threading the counter into
    // `RepertoireContext`. Both halves are named because the adapter is the only
    // live caller — a counter wired to the engine but not to the adapter would be
    // LEAKED in exactly the invisible way this map exists to catch.
    verifiedLive: {
      date: '2026-08-19',
      evidence:
        'Headless CLI, seed 42 medium: with the pool drained to 1/sphere the counter reached chaos 19.250000000000007 by tick 55 and 21.000000000000014 by tick 60 — identical across repeat runs, so same seed ⇒ same unlock tick. src/engine/__tests__/essenceEarned.test.ts drives the reader end-to-end: buildRepertoire with the counter one short of the mark omits every seeded attunement member and with the counter at the mark contains all of them, and the off-sphere arm asserts a god attuned to everything gains no member on a sphere they do not hold. Each arm falsified by breaking its guard (access gate, threshold comparison, monotonicity) and confirming the red.',
    },
  },
  {
    id: 'elder-essence-finds-foundation-cards',
    producerSystem: RUINS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Elder magic is found, not chosen: the first time a god draws essence of chaos, order, light or darkness out of a ruin or a hidden site, that sphere\'s signed cards open in their hand at the secondary tier, because no god can buy a Foundation sphere at Remembrance.',
    ulTerms: ['Nudge', 'Sphere', 'Essence'],
    mechanism: {
      kind: 'state-field',
      symbols: ['foundationSpheresFound'],
      module: 'src/engine/elderEssenceReward.ts',
    },
    // Written by `recordFoundationFinds` at the two sites that apply an elder
    // award to the pool. Deliberately NOT derived from `essenceEarnedBySphere`:
    // income pays every sphere a 4% floor, so the lifetime ledger would "find"
    // all four Foundation spheres with no ruin involved (review gate, THR-1753).
    // Every RepertoireContext builder passes it as `discovered`.
    writeSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/ruins/ruinTransformation.ts',
    ],
    readSites: [
      'src/engine/encounters/dealHand.ts',
      'src/engine/views/stage/buildNudgePhaseModel.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-10-09',
      evidence:
        'THR-1753. src/engine/__tests__/foundationDiscovery-seededRun.test.ts (seed 42, small map): transformRuinConsequence on a real elder ruin of the seeded map patches foundationSpheresFound = [chaos, order, light, darkness], emits four ruins.foundation_sphere_found traces, and buildRepertoire then holds gambit, stumble, favor, whisper, veil and undertow; a catastrophic ruin of spirit finds nothing, of darkness finds darkness only; a 60-tick ordinary run with the pool drained earns Foundation essence through income yet finds nothing. dealtCardProvenance.test.tsx renders the dealt face "Darkness found in the ruins."',
    },
  },
  {
    id: 'twilight-harvest-preserves-defining-card',
    producerSystem: NARRATIVE,
    consumerSystem: ENCOUNTERS,
    intent:
      'A god who dies is not wholly gone: the trick they were known for survives the age and turns up in the next god\'s hand, whole after a triumph and scarred after a defeat.',
    ulTerms: ['Nudge', 'Echo', 'World-Soul'],
    mechanism: {
      kind: 'function',
      symbols: ['selectEchoCard', 'buildCardEcho', 'echoCardsFromDefinitions'],
      module: 'src/engine/nudgeCardRepertoire.ts',
    },
    writeSites: ['src/engine/cycleEnd.ts'],
    readSites: ['src/engine/views/stage/buildNudgePhaseModel.ts'],
    // The tally the selection reads (`GameState.cardPlayTally`) is written at
    // nudge commit and starts empty in every new world (THR-1813: a run wakes in
    // a new world, so nothing carries the old tally) — both sides land together,
    // so this is not an optional field with no writer.
    //
    // The card echo rides `EchoDefinition` rather than a parallel carry
    // structure, so it degrades, fades, and threads the chronicle on the same
    // paths as Legacy, Monument, and Relic. Since THR-1813 it crosses into the
    // next world through the account record (`account-carries-echoes-to-the-next-world`).
  },
  {
    id: 'account-carries-echoes-to-the-next-world',
    producerSystem: NARRATIVE,
    consumerSystem: WORLDGEN,
    intent:
      'When an age ends the world remembers it: the places the god held, the mortals it raised and the relics its chosen carried are kept, and the next world wakes with them in its memory.',
    ulTerms: ['Run', 'Echo', 'Account Record'],
    mechanism: {
      kind: 'function',
      symbols: ['concludeRun', 'liveEchoes'],
      module: 'src/engine/accountRecord.ts',
    },
    writeSites: ['src/components/Game/hooks/useSimulation.ts'],
    readSites: ['src/engine/gameInit.ts'],
    // THR-1813 slice 1. The record lives outside GameState; `concludeRun` folds
    // the harvest into it when the harvest screen opens, and
    // `initializeGameStateFromIdentity` loads its live echoes into the new world.
    // Slice 2 (THR-1843) places the map echoes (`echo-seeding-writes-place-scores`).
  },
  {
    id: 'echo-lift-reads-dominion',
    producerSystem: QUINTESSENCE,
    consumerSystem: WORLDGEN,
    intent:
      "An earlier god's monument is raised until the new god feels it: ground already theirs when the old god was kin, ground that stands against them when it was opposed.",
    ulTerms: ['Echo', 'Dominion'],
    mechanism: {
      kind: 'function',
      symbols: ['dominionOf', 'matchOfScores'],
      module: 'src/engine/dominion.ts',
    },
    writeSites: ['src/engine/dominion.ts'],
    readSites: ['src/engine/seedEchoes.ts'],
    // THR-1843. Read only: the monument's lift stops when the one Dominion read
    // reaches the target band (Decided 1), so the host reads as the story says.
  },
  {
    id: 'echo-seeding-writes-place-scores',
    producerSystem: WORLDGEN,
    consumerSystem: QUINTESSENCE,
    intent:
      'The marks earlier gods left stand in the new world from its first day: a monument lifts the ground around it, an heir carries the old line, and a relic lies waiting for a hand.',
    ulTerms: ['Echo', 'Dominion'],
    mechanism: {
      kind: 'function',
      symbols: ['seedEchoes'],
      module: 'src/engine/seedEchoes.ts',
    },
    writeSites: ['src/engine/seedEchoes.ts'],
    readSites: ['src/engine/gameInit.ts', 'src/engine/phaseDominion.ts'],
    // THR-1843. Written once at world creation, after `recordSeededScores` (so
    // neglect fades a kin monument's lift) and before the faction aggregates.
    // Every reader of a place's `sphereAffinity` sees the lift.
  },
  {
    id: 'unborne-artifact-lies-at-its-place',
    producerSystem: WORLDGEN,
    consumerSystem: ATTACHMENTS,
    intent:
      "An artifact no one carries still lies somewhere: the earlier god's relic waits at its site, its page names that place, the place's page lists it, and Dominion's place reader finds it there.",
    ulTerms: ['Echo', 'Dominion'],
    mechanism: {
      kind: 'edge',
      symbols: ['lies_at', 'placeOf'],
      module: 'src/engine/seedEchoes.ts',
    },
    writeSites: ['src/engine/seedEchoes.ts'],
    readSites: ['src/engine/dominion.ts', 'src/engine/views/subjects/subjectPage.ts', 'src/engine/views/connections.ts'],
    // THR-2030. A new narrow edge rather than a widened `located_at` (~39 readers
    // take its sources as residents) or `contains` (pathfinding walks it). An
    // artifact with a bearer has no `lies_at`; the take-up verb (THR-2031) removes it.
  },
  {
    id: 'claim-item-takes-up-a-lying-relic',
    producerSystem: AMBITIONS,
    consumerSystem: ATTACHMENTS,
    intent:
      "A seeker or a wanderer can make taking up a relic left lying their work: when it completes the relic no longer lies at its place, it is theirs, and from then on it leans with its bearer — a past god's relic finds a new hand and the world says so.",
    ulTerms: ['Echo', 'Undertaking', 'Dominion'],
    mechanism: {
      kind: 'edge',
      symbols: ['claim_item', 'lies_at', 'possesses', 'takenFrom'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: ['src/data/undertaking-objects.ts'],
    readSites: ['src/engine/dominion.ts', 'src/engine/views/connections.ts', 'src/engine/undertakingProse.ts', 'src/engine/strategicActionCandidates.ts'],
    // THR-2031. The third `possesses` writer (beside `seize_item` and `mintMasterwork`)
    // and the first `lies_at` remover: `claim × Item` removes every `lies_at` and writes
    // `possesses { via: 'claimed', takenFrom }`. Refused `ineligible:not_lying_at_a_place`
    // at proposal, `already_held` at completion. Dominion's `dominionObjectScores` then
    // reads the relic through its bearer; the Inspector's `who` row names the holder.
    // `{place}` in the cell's prose reads `lies_at` during the work and `takenFrom` after.
    verifiedLive: {
      date: '2026-10-27',
      evidence:
        'THR-2031. `check:undertaking-live -- cell.control_claim.item --seed 42 --seed 99 --account sample` proved on both seeds (`claim_item:ok` on `echo_relic_echo_sample_relic`). A 240-tick sample-account run took the Hollow Bell on day 10.8 (seed 42) and day 4.6 (seed 99), under its own name. Non-vacuous by `src/engine/__tests__/claimItem.test.ts`: `readThrough` is `unborne` before and `bearer` after, the borne relic fails `already_held` with the edge count unchanged, and a loose item is refused `not_lying_at_a_place`.',
    },
  },
  {
    id: 'awake-hungers-gate-remembrance',
    producerSystem: NARRATIVE,
    consumerSystem: PROGRESSION,
    intent:
      'Your first age offers four hungers, each with one court; each age wakes another hunger, chosen by you from two that stir, and a hunger you have played opens its second court.',
    ulTerms: ['Run', 'Account Record'],
    mechanism: {
      kind: 'function',
      symbols: ['awakeHungers', 'openCourts', 'wakeHunger', 'offerAwakeHungers'],
      module: 'src/engine/accountRecord.ts',
    },
    writeSites: ['src/engine/accountRecord.ts', 'src/components/Remembrance/RemembranceFlow.tsx'],
    readSites: ['src/components/Remembrance/RemembranceFlow.tsx', 'src/components/Remembrance/TransformationBeat.tsx'],
    // THR-1844 slice 3. `concludeRun` names the two stirring hungers and opens the played
    // hunger's second court; *The world remembers* calls `wakeHunger`; Transformation
    // offers only `awakeHungers` (via `offerAwakeHungers`) and the court step `openCourts`.
  },
  {
    id: 'sealed-cards-gate-the-offering',
    producerSystem: NARRATIVE,
    consumerSystem: PROGRESSION,
    intent:
      'Some powers are sealed when the first world wakes; each age unseals two, leaning to the spheres the last god drew on, and the world never offers a sealed one.',
    ulTerms: ['Run', 'Account Record'],
    mechanism: { kind: 'state-field', symbols: ['sealedCardIds'] },
    writeSites: ['src/engine/gameInit.ts'],
    readSites: ['src/engine/godProgression.ts'],
    // THR-1844 slice 3. The sealed set is the run-1 reservoir (`runOneSealedCardIds`,
    // computed from the catalog) less the account's `unsealedCardIds`; `concludeRun` draws
    // two more each run end. Copied onto GameState at world creation so the tick loop
    // never reads storage; absent on the dev routes, tests and the CLI (nothing sealed).
  },
  {
    id: 'mandate-completion-ends-age',
    producerSystem: PROGRESSION,
    consumerSystem: DOOM,
    intent:
      'Finishing the Mandate ends the age in triumph, at once, instead of play running on until doom ends it anyway.',
    ulTerms: ['Mandate', 'Doom Clock', 'Run'],
    mechanism: { kind: 'state-field', symbols: ['mandateState'] },
    writeSites: ['src/engine/phaseMandate.ts'],
    readSites: ['src/engine/orchestrator.ts'],
    // THR-1381 E3. `phaseMandate` (post-narrative) sets the flag; `phaseDoomExpiry`, later in
    // the same tick, starts the Twilight from it before its own doom branch, tracing
    // `age.ended { by: 'mandate' }`. No floor: Law 31 limits doom only.
  },
  {
    id: 'mandate-ledger-reckons-twilight',
    producerSystem: PROGRESSION,
    consumerSystem: NARRATIVE,
    intent:
      'The end of the age says what the Mandate came to: a fulfilled one names the place or mortal where the god\'s hand raised it most, and a Doom ending says in a word how near it stood.',
    ulTerms: ['Mandate', 'Doom Clock', 'Run'],
    mechanism: { kind: 'state-field', symbols: ['mandateState'] },
    writeSites: ['src/engine/phaseMandate.ts'],
    readSites: ['src/engine/twilight.ts', 'src/engine/raceForecast.ts'],
    // THR-2254 — `raceLeverPlaceId` (raceForecast) also reads `godHeld`: the race lever names
    // the god's place with the largest held share in the short Mandate sphere.
    // THR-2250 (plan 2026-11-19-thr-2245 Decision 6). `phaseMandate` folds credits into
    // `godHeld` (per `entityId|sphere`) and computes `progress`; `ageEnding` reads them into
    // `AgeEnding.reckon` — `topGodHeldEntity` + `mandateWhere` on a Mandate ending,
    // `doomMandateReckon` on a Doom ending (thresholds in twilight-content.ts) — and
    // AgeTwilightScreen renders it under the ending line.
  },
  {
    id: 'doom-clock-paces-mandate-race',
    producerSystem: DOOM,
    consumerSystem: PROGRESSION,
    intent:
      'The game can say which clock ends the age at the current pace: once a day the Mandate phase samples both clocks and reads which lands first, holding a new reading two days before it shows.',
    ulTerms: ['Mandate', 'Doom Clock', 'Run'],
    mechanism: { kind: 'state-field', symbols: ['doomClock', 'mandateState'] },
    writeSites: ['src/engine/phaseDoom.ts', 'src/engine/phaseMandate.ts'],
    readSites: [
      'src/engine/raceForecast.ts',
      'src/debug-bridge.ts',
      'src/engine/views/subjects/godSheet.ts',
      'src/engine/views/godRail.ts',
      'src/engine/views/warmRecap.ts',
    ],
    // THR-2251 (plan 2026-11-19-thr-2246, ticket 1). `phaseMandate` reads `doomClock.progress`
    // and `wokeAtTick` (through `doomFloorMetAtTick`) beside the Mandate's `progress`, and
    // `sampleRace` / `projectRace` / `settleRace` write `mandateState.raceWatch`. A turn or
    // the first sight pushes one `mandate_progress` alert and traces `mandate.race_turned`.
    // THR-2252 (ticket 2) adds the view readers: `selectRaceView` / `selectRaceLever` (godSheet)
    // feed the folded rail word (godRail), the Mandate block, the Mandate and Doom dialogs
    // (through DialogHost), and `warmRecap`'s `race` line kind.
  },
  {
    id: 'age-end-writes-resonance-memories',
    producerSystem: NARRATIVE,
    consumerSystem: WORLDGEN,
    intent:
      'When an age ends the World-Soul keeps a few lines about it — how it ended, what the world leaned to, the god\'s greatest mark — and older ones fade.',
    ulTerms: ['World-Soul', 'Account Record', 'Run'],
    mechanism: {
      kind: 'function',
      symbols: ['captureAgeMemories', 'buildTwilightBeats', 'openTwilight'],
      module: 'src/engine/twilight.ts',
    },
    writeSites: ['src/engine/accountRecord.ts'],
    readSites: ['src/components/Game/hooks/useSimulation.ts'],
    // THR-1381 E5. `concludeRun` fades and prunes the carried memories, then appends this
    // age's through `captureMemory`. Reader this run: the ceremony's third beat, built by
    // `openTwilight` in useSimulation. The next world loads them into `worldSoul.resonance`
    // (gameInit, through the account record); showing them there is THR-1971.
  },
  {
    id: 'world-tilt-shapes-cosmology',
    producerSystem: QUINTESSENCE,
    consumerSystem: WORLDGEN,
    intent:
      'Each new world leans a little toward the spheres earlier gods drew on, and drifts back toward balance over time.',
    ulTerms: ['World Tilt', 'Cosmology Profile', 'Account Record'],
    mechanism: {
      kind: 'function',
      symbols: ['tiltCosmology', 'worldTiltFactors'],
      module: 'src/engine/accountRecord.ts',
    },
    writeSites: ['src/engine/accountRecord.ts'],
    readSites: ['src/engine/gameInit.ts'],
    // THR-1813 Decided 8: the fundament the account keeps is blended at run end
    // (`concludeRun`, two `blendFundaments`) and bends the next world's cosmology
    // profile at creation, because `fundament.sphereWeights` is overwritten every tick.
  },

  // ── Agent-decided branches (THR-894) ──────────────────────────────────────
  {
    id: 'branch-decision-writes-archetype-drift',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      'A fork the mortal took becomes part of who they are: taking the cunning branch drifts them cunning, so a mortal the player keeps leaning one way visibly becomes that person instead of resetting each encounter.',
    ulTerms: ['Archetype Drift', 'Nudge'],
    mechanism: {
      kind: 'function',
      symbols: [
        'applyAgentDecidedBranches',
        'decideBranchPole',
        'decideBranchRoute',
        'driftAxisIdForValuePair',
      ],
      module: 'src/engine/encounters/branchDecision.ts',
    },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: [
      'src/engine/encounters/driftAccumulator.ts',
      'src/engine/orchestrator/phaseDriftDecay.ts',
      'src/engine/encounterAftermath.ts',
    ],
    // The decision writes through `applyDriftMagnitude` — the shared drift
    // accumulator — so decay, threshold crossings, and the
    // `archetype_drift_register` reveal all read it without a second path. The
    // meta pair `courage_prudence` has no canonical `${reach}_axis` id, so it
    // keys the drift store on its own pair name; canonical readers simply do
    // not find it, which is the fail-soft the decision needs to stay decidable.
    //
    // No `verifiedLive`: the engine side is wired and falsified (9-of-23 red
    // with the call removed), but no shipped template authors a `decidedBy`
    // branch yet — THR-883 owns that content. Badging LIVE here would badge a
    // path nothing travels (the THR-614 error class).
    deferralTicket: 'THR-883',
  },

  // ── The Undertow's value drift (THR-1179) ─────────────────────────────────
  {
    id: 'undertow-card-drifts-mortal-values',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      'The card that says it changes who the mortal is actually changes it, on the same axis their own choices move — so a god who keeps reaching for the ugly method is visibly making someone, not renting a bonus.',
    ulTerms: ['Archetype Drift', 'Nudge'],
    mechanism: {
      kind: 'function',
      symbols: ['dispatchNudgeCommitments', 'collectNudgeValueDrifts', 'driftTowardPole'],
      module: 'src/engine/encounters/nudgeDispatch.ts',
    },
    writeSites: ['src/engine/encounters/branchDecision.ts'],
    readSites: [
      'src/engine/encounters/driftAccumulator.ts',
      'src/engine/orchestrator/phaseDriftDecay.ts',
    ],
    // `driftTowardPole` was made exported rather than copied, which is the whole
    // point of the row: a card-driven shift and a choice-driven one accumulate into
    // one axis entry and decay toward one baseline. Two writers would have produced
    // a split that no test could see, because each path's own suite would pass while
    // the mortal's position depended on which system moved them.
    //
    // The magnitude is deliberately below `BRANCH_DECISION_DRIFT_MAGNITUDE`: a
    // decision the mortal made should say more about them than a nudge slipped
    // under it.
    //
    // No `verifiedLive`: the engine path is wired and falsified (the dispatch arm
    // reds its liveness tests when the drift loop is stubbed out), but no shipped
    // template authors a `valueDrift` card yet — THR-1130 owns that content.
    // Badging LIVE would badge a path nothing travels (the THR-614 error class).
    deferralTicket: 'THR-1130',
  },

  // ── Strategic Projects & Control → audit-on-touch (THR-1292 slices 2–3) ────
  // This subsystem was ⚪ UNAUDITED. These two rows cover exactly the seams this
  // plan creates; the board-telemetry row the plan also names belongs to slice 5,
  // where its consumer starts existing.
  {
    id: 'shared-step-resolution-two-callers',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: ENCOUNTERS,
    intent:
      'One band ladder decides every outcome in the game. An encounter step and an undertaking checkpoint that disagreed about what a critical failure is would be two games wearing one vocabulary — the same roll reading as disaster in a scene and a shrug in a project.',
    ulTerms: ['Outcome Band'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveStepCore', 'mapResolverOutcomeToStep'],
      module: 'src/engine/stepResolutionCore.ts',
    },
    writeSites: ['src/engine/stepResolutionCore.ts'],
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/engine/undertakingCheckpoints.ts',
    ],
    // The row deliberately did not exist in slice 2. It was written with one
    // caller, and a row asserting *two* would have been the fiction this map
    // exists to prevent. Slice 3 landed the second caller, so it is true now.
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        'stepResolutionCore.contract.test.ts pins the permitted direct-caller set and asserts the encounter entry point and a direct core call agree on band/roll/probability; the second caller is exercised in the live simulation by undertakingCheckpointLiveness.test.ts (630 rolled checkpoints across all six bands on a 150-tick seed-42 run).',
    },
  },
  {
    id: 'undertaking-checkpoint-events',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: NARRATIVE,
    intent:
      'What happens to an agent’s undertaking reaches the player — the setback, the doubling-down, the abandonment — instead of progress silently accruing until a thing appears in the world with no story attached to it.',
    mechanism: {
      kind: 'event',
      symbols: [
        'undertaking_checkpoint', 'undertaking_fork', 'resolveMomentPresentation',
        'followedAgentIds', 'pendingUndertakingMoments', 'moment_surface',
      ],
      module: 'src/engine/undertakingCheckpoints.ts',
    },
    writeSites: [
      'src/engine/undertakingCheckpoints.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/undertakingMoments.ts',
    ],
    readSites: [
      // The player-facing consumer (THR-1299 slice 3): GameView pops the queue into
      // its `pendingMoment` slot and the card renders it. The trace buffer stays a
      // read site — `moment_surface` is what a CLI sweep counts.
      'src/components/Game/GameView.tsx',
      'src/components/Game/MomentCard.tsx',
      'src/components/Game/momentCardModel.ts',
      'src/engine/traceBuffer.ts',
    ],
    // Eight days LEAKED, on purpose. Slice 1 (THR-1299) made the follow predicate
    // court-position-aware; slice 2 gave the stream its consumable half
    // (`state.pendingUndertakingMoments`, `moment_surface`); neither added a
    // surface, and the row said so each time rather than badging a path nothing
    // travelled. Slice 3 is the surface. THR-1293's Done-when — a player-facing
    // consumer, a second reader of `followedAgentIds`, this deferral dropped —
    // is satisfied here and the ticket is closed by reference in the closeout.
    verifiedLive: {
      date: '2026-09-02',
      evidence:
        'THR-1299 slice 3. `MomentCard.tsx` renders the oldest unacknowledged interrupt-tier `UndertakingMomentRecord`; GameView fills its `pendingMoment` slot only while no other interrupt is open and renders the card only while that stays true, so collation (encounter first, never two modals) holds by construction rather than by a priority table. The card is in the interrupt registry (`interruptModalOpen`, `getDebugOpenModals` → `MomentCard`) so it auto-pauses with its cause named on the face. Acknowledge routes through `acknowledgeUndertakingMoment`, the queue\'s single writer, and traces `acknowledged`; the pop traces `opened`. Non-vacuous by `src/components/Game/__tests__/GameView-momentCard.test.tsx`, which renders the real GameView, follows every mortal with a live undertaking through the debug lever, drives real ticks through the tick bridge until an interrupt-tier record exists, and asserts the card is in `getDebugOpenModals`, that acknowledging it flips the record through the live state provider, and that the `opened` / `acknowledged` traces fired; plus `momentCardModel.test.ts` (chips are state-backed per class, the named-loss complication, the divine-hand chip, the forward drive link off a real outcome node, the action slot gated on a live project) and `MomentCard.test.tsx` (every class renders without numerals, acknowledge, the two-beat Inspire arm, an unaffordable verb fails inline). Browser proof at 1920×1080 on `?view=game&seeded&size=medium` via `__DEBUG.followAgent` + `__DEBUG.tick`, recorded on the closing PR.',
    },
  },
  {
    id: 'undertaking-completion-grows-capability',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'Finishing a long work raises the mortal’s capability in the Reach that work leaned on — which the raw-score walk, the tier words and the calling all read, so a mortal who finishes enough of one kind of work can have the world rename what it calls them.',
    mechanism: {
      kind: 'property',
      symbols: ['domainCapabilities', 'growCapabilityOnCompletion', 'capabilityGrowth', 'UNDERTAKING_COMPLETION_CAPABILITY_GROWTH', 'CAPABILITY_MAX'],
      module: 'src/engine/undertakingCapabilityGrowth.ts',
    },
    writeSites: ['src/engine/undertakingCapabilityGrowth.ts', 'src/engine/strategicActionLifecycle.ts'],
    readSites: ['src/engine/domainCapability.ts', 'src/engine/agentDetail.ts'],
    verifiedLive: {
      date: '2026-09-08',
      evidence:
        'THR-1440. `growCapabilityOnCompletion` is the one writer of `domainCapabilities` in the undertaking lifecycle, called from the project completion terminal in `advanceStrategicProjects` and nowhere else — the failure and abandonment terminals build their rows through `buildFailureHistory` and pay nothing, and the instant terminal deliberately pays nothing either (an instant cell has no checkpoints, so it cannot fail and was measured as a no-risk farm: with it paying, the starvation contract’s zeroed hero never idled at all even at 60 ticks, because `observe × area` targets its own hex and one free watch lifts Eye off zero and widens awareness). The read side is `computeRawScore`, which starts from the node’s `domainCapabilities[domain]` before any trait/artifact walk, so a grown Reach moves the tier and the calling on the same tick — the write is placed before the calling recompute for exactly that reason. Non-vacuous by falsification and by a control arm: neutering the writer reddens 4 of 11 assertions in `undertakingCapabilityGrowth.test.ts`, and re-running the live measurement with it disabled drops carriers-risen from 12 · 10 to **0 · 0** on seeds 42 · 99, which is also the proof that nothing else writes the field during a run. Live population (small world, 150 ticks, one seed per process): 22 · 28 rider-paying completions against 66 · 61 total, 0 · 0 on non-completed terminals, 7 · 4 carriers rising on their leading Reach. Tier crossings are honestly small — 31 vs 29 and 41 vs 41 against the control arm, so the rider’s own contribution is +2 and 0; the constants are the named lever.',
    },
  },
  {
    id: 'capability-thresholds-read-the-reach-share',
    producerSystem: QUINTESSENCE,
    consumerSystem: AMBITIONS,
    intent:
      'Every capability requirement — who can take up an ambition, when its milestones are met, when it is abandoned, whether a spell can be cast, whether a guild opens its door — reads one number on the scale its author wrote it on, so the capable take up great works and milestones take time.',
    ulTerms: ['Domain Capability', 'Prerequisite'],
    mechanism: {
      kind: 'function',
      symbols: ['computeReachShare', 'computeReachShares', 'REACH_SHARE_FULL_RAW', 'meetsJoinPrerequisites'],
      module: 'src/engine/domainCapability.ts',
    },
    writeSites: ['src/engine/domainCapability.ts', 'src/data/reach-share-constants.ts'],
    readSites: [
      'src/engine/ambitionTick.ts',
      'src/engine/worldSeed.ts',
      'src/engine/gameInit.ts',
      'src/engine/graphConditions.ts',
      'src/engine/spellActivation.ts',
      'src/engine/effects/effectPredicates.ts',
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/engine/phaseDivinePremonition.ts',
      // THR-1580: social-scene wealth and power leverage compare two agents' standing.
      'src/engine/socialLeverage.ts',
      // THR-1580: the anomaly discovery Eye gate and Eye/Veil pull read the share.
      'src/engine/encounterScoring.ts',
      // THR-1580: the god's reach tiers (Deepening crossings) and practice damping.
      'src/engine/phaseAscendantProgression.ts',
      // THR-1580: encounter awareness hop counts (the candidate pool's horizon).
      'src/engine/encounterAwareness.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
      'scripts/reach-gate-census.ts',
    ],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        'THR-1562. Before, the seven requirement sites read four different numbers: ambition floors, milestones and abandonment compared the raw store (10–40+) against 0–1 thresholds, so every mortal passed every floor, milestones passed on first check and abandonment never fired; spells and `reach_above:` read `properties.domainCapability` (singular), which nothing writes; guild joins compared the dice curve against thresholds authored raw. Now all read `computeReachShare` (effective raw ÷ 40, capped at 1). Asserting tests: `reachShare.test.ts` (the function; each site — floors via the snapshot, a shipped spell and its `reach_drain` check, the shipped `reach_above:star:0.10` trickle, a thieves-guild join, the premonition window; a corpus test that every authored threshold kind is 0 < t ≤ 1; the abandonment idiom) and `graphConditions.test.ts` (a fail with the reader supplied; an un-migrated 0–1 fixture fails closed). Live, `npm run census:reach-gates`, medium, seeds 42 · 99 × 150 ticks, before (main 07d51e3e) → after: milestones completed 270 · 322 → 29 · 36; ambitions completed 33 · 38 → 6 · 5; abandoned 4 · 2 → 12 · 26; reach term of the winning ambition score 100% → 78% · 77%; mortals-with-capabilities holding ≥1 eligible ambition 100% · 100%; protagonist milestones met on first check at tick 0 66% · 64% → 49% · 51%.',
    },
  },
  {
    id: 'cell-completion-renews-control-stance',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'A hold is kept by working it (THR-1287). The band and the cell variant an undertaking completion already carries decide whether the holder’s control stance renews — so the neglect loop, which before this had no counterparty at all and could only ever increment, is finally something a mortal can push back against.',
    ulTerms: ['Outcome Band'],
    mechanism: {
      kind: 'function',
      symbols: [
        'renewControlStance', 'CONTROL_RENEWING_VARIANTS',
        'STRATEGIC_CONTROL_RENEWAL_MIN_BAND', 'STRATEGIC_CONTROL_RENEWAL_RECOVERY',
        // The two numbers the renewal writes are the contract's shared surface — they
        // are what every consumer below actually reads off the stance record.
        'neglectTicks', 'degradation',
      ],
      module: 'src/engine/strategicActionLifecycle.ts',
    },
    writeSites: ['src/engine/strategicActionLifecycle.ts'],
    readSites: [
      // The neglect loop is the consumer that matters — it walks the renewed array in
      // the same pass, which is what makes a reset survive the tick that produced it.
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/strategicTelemetry.ts',
      'src/engine/strategicPresentation.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        'THR-1287. `renewControlStance` is the only code path in `src/` that ever writes `neglectTicks: 0` outside stance creation, or lowers `degradation` at all — before it, every stance collapsed at grace(10) + 20 degrading ticks whatever its holder did. Non-vacuous on a **generated** world by `controlRenewalReach.test.ts` (heavy lane): a small seed-42 world warmed 20 ticks, two mortals claimed onto two unheld Locations they actually stand at through the world’s own `claimControl`, then driven 45 ticks with the *only* difference being that one holder harvests every 5 ticks — the worked hold is still `active` past the collapse window with its `controls` edge intact, the unworked twin is gone and its edge released. The band rule is falsified rather than asserted in `controlRenewal.test.ts`: every one of the six `STEP_OUTCOMES` is swept and renewal tracks ladder rank against the constant exactly, with `near_miss` — the band `isStepSuccess` would have wrongly admitted — pinned as renewing nothing. An instant cell (`use`, duration [0,0,0]) renews on completion alone, matching `executeInstantMutation`’s own documented contract that a bandless instant completion takes the plain-success row; a *checkpointed* cell that lost its band still renews nothing, and both arms are pinned. **Updated by THR-1450:** such a cell no longer *reaches* the resolver bandless — the instant arm now stamps `INSTANT_COMPLETION_BAND` at the call site, because leaving the convention to each reader had already cost the harvest its entire payout. This row is unmoved either way: `renewControlStance` skips the rank test outright when `checkpointed` is false, so it never consulted the band on this path.',
    },
  },
  // ─── A held town is a faction position (THR-1448) ────────────────
  // Four rows, the first for Factions & Succession outside the territorial seam.
  {
    id: 'held-town-opens-realm-standing',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: FACTIONS,
    intent:
      'A hold on a Realm’s ground opens a standing with that Realm (THR-1448). The standing is a reading over the active stances and the political map; its one write is the `member_of` edge `reconcileHoldStandings` mints once per stance through `joinFaction`, seeded inside *subject* by writing `reputation` — never `rank` — so `meetsFactionRankRequirement` opens and the court’s content reaches the keeper. The membership outlives the hold.',
    ulTerms: ['hold', 'Realm', 'Faction'],
    mechanism: {
      kind: 'function',
      symbols: [
        'reconcileHoldStandings', 'holdStanding', 'HOLD_STANDING_REPUTATION_SEED', 'joinFaction',
        // The consumers read the edge the write leaves — the same membership every other path reads.
        'getFactionMembershipEdges', 'meetsFactionRankRequirement',
      ],
      module: 'src/engine/strategicActionLifecycle.ts',
    },
    writeSites: ['src/engine/strategicActionLifecycle.ts', 'src/engine/phaseStrategicProjects.ts'],
    readSites: [
      'src/engine/factionQuestGeneration.ts',
      'src/engine/factionReputation.ts',
      'src/engine/agentDetail.ts',
    ],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1448. On a fixture (`holdStanding.test.ts`): a stance on a town inside a Realm’s projection mints `member_of` with `reputation = HOLD_STANDING_REPUTATION_SEED`, `rank` stays 0 and derives to *subject*; a second pass writes and announces nothing; an existing member reads `membershipMinted: false` and keeps their reputation; a wilds stance opens nothing; a gone stance traces `position_closed` and leaves the edge. On a **generated** world (`holdStandingReach.test.ts`, heavy lane, seed 42 small): a real mortal claims a real town on a Realm’s ground through `claimControl`, one `runTick` traces `position_opened` naming the projection’s Realm with the membership minted at the seed, and collapsing the stance closes the standing with the membership present.',
    },
  },
  {
    id: 'held-town-affinity-on-the-board',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: AMBITIONS,
    intent:
      'A keeper’s work leans toward what they hold (THR-1448). `computeTemperamentWeight` gains one additive term keyed on the *candidate’s object* — `1` on a Location the actor holds through an active stance, `HELD_REALM_AFFINITY_SHARE` on the Realm’s other holdings, `0` elsewhere — so it discriminates by construction rather than paying every candidate (THR-1301). Carried on `boardTop[].heldTownAffinity` so the census can measure its spread.',
    ulTerms: ['hold', 'Undertaking'],
    mechanism: {
      kind: 'function',
      symbols: ['heldTownAffinity', 'computeTemperamentWeight', 'HELD_TOWN_AFFINITY_WEIGHT', 'HELD_REALM_AFFINITY_SHARE', 'createHoldReader'],
      module: 'src/engine/holdStanding.ts',
    },
    writeSites: ['src/engine/holdStanding.ts'],
    readSites: ['src/engine/decisionBoard.ts', 'src/engine/phaseAgentDecision.ts'],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1448. `decisionBoardHeldTown.test.ts`: the same `use × Location` cell aimed at the held town, at a Realm holding and at an unrelated town scores three distinct `heldTownAffinity` values (1 / share / 0) on one board and the held town wins by exactly `HELD_TOWN_AFFINITY_WEIGHT` on the temperament weight with EVT and desire equal; a board with no standing is score-for-score the board before the term. `holdStandingReach.test.ts` repeats the pair on a generated world against the keeper’s *real* standing, and reports the term’s distribution across the keeper’s live boards over ten ticks.',
    },
  },
  {
    id: 'requires-hold-gates-town-keeper-content',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A template carrying `requiresHold: { ofRealm: true }` is offered only to a mortal whose hold standing names the Realm whose ground the encounter sits on (THR-1448). Read in the filter beside `requiredReputationWith` with the same fail-open convention: an unresolvable template or an absent reader passes, because a gate that can only hide content must never empty a pool on a lookup miss.',
    ulTerms: ['hold', 'Realm', 'Encounter'],
    mechanism: {
      kind: 'module-export',
      symbols: ['requiresHold', 'filterByPrerequisites', 'standingFor', 'groundRealmOf'],
      module: 'src/engine/encounterFilterPipeline.ts',
    },
    writeSites: ['src/data/encounters/keepers-petition.ts', 'src/data/encounters/crowns-reckoning.ts'],
    readSites: ['src/engine/encounterFilterPipeline.ts'],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1448. `holdStandingGates.test.ts`: the keeper of the encounter’s Realm is admitted and a stranger in the same town is hidden; a keeper of a *different* Realm is hidden (the encounter’s ground decides); a keeper whose town is in the wilds is hidden; no reader, an unresolvable template id, and a location the map cannot place each fail open for the keeper while the stranger stays hidden; the court’s own rows are untouched. Repeated on a generated world in `holdStandingReach.test.ts`.',
    },
  },
  {
    id: 'held-town-supplies-keeper-content-past-rank-access',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: FACTIONS,
    intent:
      'The town’s business arrives at the keeper’s door for as long as they keep the town, not for as long as the court likes them (THR-1448). `generateFactionQuestCandidates` offers a keeper every `requiresHold` template of the Realm the standing names regardless of the rank’s `encounterAccess` allowlist — which is `[]` at *stranger* — while the court’s general rows keep the allowlist and stop when the seeded reputation fades.',
    ulTerms: ['hold', 'Realm', 'Faction'],
    mechanism: {
      kind: 'function',
      symbols: ['getHoldTemplates', 'generateFactionQuestCandidates', 'getAccessibleTemplates', 'requiresHold', 'standingFor'],
      module: 'src/engine/factionQuestGeneration.ts',
    },
    writeSites: ['src/engine/factionQuestGeneration.ts'],
    readSites: ['src/engine/phaseAgentDecision.ts'],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1448. The decayed-*stranger* arm, falsified not asserted (`holdStandingGates.test.ts`): a keeper at reputation 0.05 (below *subject* 0.15) is supplied both town-keeper rows and none of the three court rows; a non-keeper member at the same reputation is supplied neither (the pre-fix arm); a keeper at *subject* gets the court rows through the allowlist and each keeper row exactly once; the arm keys on the Realm the standing names, so a member of Brenn keeping a town on Aldmark’s ground gets nothing from Brenn; without a reader the path is what it was. Repeated on a generated world in `holdStandingReach.test.ts` by dropping the keeper’s edge below the ladder’s subject floor.',
    },
  },
  {
    id: 'seize-retires-losers-control-stance',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'THR-1286’s invariant — live `controls` edges equal active stances — has to survive a place changing hands, not only a place being neglected. A seized hold retires the loser’s stance instead of leaving them a live record over somewhere that is no longer theirs.',
    mechanism: {
      kind: 'function',
      symbols: ['applySeizeRetirement', 'retireControl', 'transferHolding', 'controls', 'active'],
      module: 'src/engine/strategicActionLifecycle.ts',
    },
    writeSites: ['src/engine/strategicActionLifecycle.ts'],
    readSites: ['src/engine/strategicActionLifecycle.ts', 'src/engine/strategicTelemetry.ts'],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        'THR-1287, written as a pin first and found broken. `transferHolding` (`src/engine/holdings.ts`) resolves owners through `findOwnersOf`, which reads `owns` edges **only** — so a Location held through a `controls` stance reads as unowned to it and the seize took the “seize of the unowned is a claim” branch: the seizer got a fresh `owns` edge (correctly — a seized place is a Freehold, THR-1280) while the incumbent kept both a live `StrategicControlState` and a live `controls` edge over somewhere already handed on, then sat out a full grace-plus-degradation window before collapsing on it. `controlRenewal.test.ts` drives the real `control:seize × Location` semantic and asserts active stances equal live strategic `controls` edges afterwards, with a pre-seize guard so “no active stance for the loser” cannot pass vacuously; the assertion is red without `applySeizeRetirement`.',
    },
  },
  {
    id: 'undertakings-reach-the-player',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: NARRATIVE,
    intent:
      'What the player sees of a mortal’s work, on three surfaces that never list capability on a person: the Undertakings codex page (one card per live cell, generated from the registry and the grid’s dispositions — who tends to do it derived under the division rule), the roster’s doing-line (what each mortal is in the middle of, in words), and the ledger that names each finished deed by verb and object with the object linked.',
    mechanism: {
      kind: 'property',
      symbols: ['doingLine', 'deed', 'describeDeed', 'buildUndertakingCodexEntries', 'callingsForCell', 'UNDERTAKING_VERB_GERUNDS', 'UNDERTAKING_VERB_DEEDS'],
      module: 'src/engine/undertakingDeed.ts',
    },
    writeSites: [
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/undertakingDeed.ts',
      'src/engine/strategicPresentation.ts',
      'src/data/undertaking-verb-prose.ts',
      'src/data/division-rule-tables.ts',
    ],
    readSites: [
      'src/components/Codex/undertakingCodex.ts',
      'src/components/Codex/codexRegistry.ts',
      'src/components/Game/ThreadsPanel.tsx',
      'src/engine/views/subjects/personRows.ts',
      'src/engine/agentArc.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        'THR-1434. The codex builds one card per live cell from `UNDERTAKING_CELL_TEMPLATES` and `LIVE_CELL_NOTES` (49 = 49 on the shipped grid, `validateUndertakingCodex` fails by name on a cell without a phrase, glyph, lexicon line or note); the roster reads `activeProject.doingLine` composed in `getAgentStrategicSummary`; the lifecycle names the deed once (`describeDeed`) on the history entry and the completion event’s `refs`, and the arc strip renders it with the object linked. Non-vacuous by `codexUndertakings.test.ts` (count equals live cells, game words only, derivation reversible, the guard falsified on an injected template), `ThreadsPanelDoingLine.test.tsx` (phrase + progress word, trouble word, "and more", nothing when idle), `JourneyTabDeed.test.tsx` (verb tooltip, linked object, plain object with no page) and `undertakingDeed.test.ts` (the namer’s branches and the real pipeline: an instant cell through the review lever writes its deed). Browser proof on the closing PR: the codex section open on a card, a roster with three mortals mid-work, Ashara’s ledger with two linked deeds.',
    },
  },
  {
    id: 'undertaking-ownership-agrees-with-writers',
    producerSystem: ATTACHMENTS,
    consumerSystem: AMBITIONS,
    intent:
      'The undertaking object registry reads who holds a thing through the edges the world actually writes — a faction through the leader the succession seam derives, a companion through `accompanies`, a condition as one mortal’s borne `has_trait` edge, a standing as one ordered pair from `reputation_with` or the seeded `relates_to`, an item never a catalog template, a route as the identity node the cell now mints — so the verbs a kind declares find something to act on instead of refusing `no_owned_object` on every seed.',
    ulTerms: ['Undertaking', 'Condition', 'Companion', 'Standing'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveObjectOwners', 'ownersOf', 'gateExemption', 'eligibility', 'edgeTypes', 'CATALOG_TEMPLATE_IDS', 'mintRouteIdentity', 'ownershipCensus'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: [
      'src/engine/worldSeed.ts',
      'src/engine/companions.ts',
      'src/engine/reputation.ts',
      'src/engine/phaseFactionSuccession.ts',
      'src/engine/rewardPool.ts',
      'src/engine/tradeRouteOps.ts',
    ],
    readSites: [
      'src/data/undertaking-objects.ts',
      'src/engine/undertakingMotive.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/engine/undertakingResolver.ts',
      'scripts/census-ownership.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-08',
      evidence:
        'THR-1436. `resolveObjectOwners` answers in order — the type’s own `ownersOf`, an edge object’s source, the `ownedVia` walk — and a type declares one of the two, never both (pinned in `undertaking-objects.test.ts`). The Condition object is the borne edge: `cure_condition` on a definition with two bearers removes exactly one bearer’s edge, and the cure on an ally is not motive-gated while the cure on a stranger is (`undertakingOwnershipReaders.test.ts`). Standing enumerates both edge types deduplicated by ordered pair, the score winning; catalog templates are excluded from Items by id; `create × Route` reports the identity node. Counted on a generated world by `npm run census:ownership` (objects · owned · owned by a deciding mortal, per kind) and the CLI `objects` readout; the cells census on the closing PR shows `no_owned_object` gone for faction, condition and companion and `no_object_exists` gone for standing. THR-1438 extended the reader with a **living**-commander rule for Company and Army (a dead commander leaves a band unowned, which is what `claim × Company` waits for) and added the `eligibility` hook beside `gateExemption` — a precondition about the world rather than about who holds what, consulted after ownership and before the motive gate, refused on the board as `ineligible:<reason>:<target>` and failing closed on a throw.',
    },
  },
  {
    id: 'group-command-changes-through-one-writer',
    producerSystem: 'Companies & Group Travel',
    consumerSystem: AMBITIONS,
    intent:
      'A group\'s command changes hands in exactly one place. `setCommander` removes the standing `commanded_by`, writes one carrying `via` (formation | promotion | claim | mutiny | coup), and makes the `member_of` roles agree — so group movement, cohesion, battle resolution, the war readout and the roster all read one edge, and a chronicle can tell a promotion from a mutiny. The three spawn-time writers keep their own ids deliberately: they say who a group was *raised* under, which is not a command changing hands.',
    ulTerms: ['Company', 'Army', 'Undertaking'],
    // A NEGATIVE as much as a positive: no module other than `groupCommand.ts` may
    // repoint a standing `commanded_by`. The defect this row exists to prevent is the
    // one THR-1438 found — `promoteNewLeader` repointing the edge silently inside the
    // dissolution sweep, so a commander's death never read as a vacancy and the two
    // claim cells could not have fired at all.
    mechanism: {
      kind: 'function',
      symbols: ['setCommander', 'CommandVia', 'commanded_by'],
      module: 'src/engine/groups/groupCommand.ts',
    },
    writeSites: [
      'src/engine/groups/groupCommand.ts',
      'src/engine/groups/groupDissolution.ts',
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/groups/groupQueries.ts',
      'src/engine/groups/groupMovement.ts',
      'src/data/undertaking-objects.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-08',
      evidence:
        'THR-1438. `promoteNewLeader` now calls `setCommander(..., \'promotion\')` and the old `promoted: true` property is gone — measured before the change as one writer and **zero readers**, so the rename repointed nobody. The four cells that change a command (`claim × Company`, `claim × Army`, `seize × Company`, `seize × Army`) call the same writer with their own `via`. Pinned in `src/engine/__tests__/peopleThingsOps.test.ts`: the edge is replaced not appended (exactly one `commanded_by` after), roles flip to `member` on everyone but the new commander, a claimant who was never a member is admitted as `leader`, and a missing group or actor writes nothing and returns the reason. On a generated small world (seed 42, tick 30) a commander marked dead through `markMortalDead` makes `cell.control_claim.company` and `cell.control_claim.army` appear on a living member\'s board where neither was offered before (`peopleThingsCells.test.ts`).',
    },
  },
  {
    id: 'worldgen-seeds-the-living-world',
    producerSystem: 'World Generation, Terrain & Places',
    consumerSystem: AMBITIONS,
    intent:
      'Worldgen seeds what the systems need on tick 0 — more protagonists (`AGENT_COUNT_BY_MAP_SIZE`), trade routes with identity nodes, freeholds, possessions, standing quarrels, marks and capital garrisons — and, since THR-1630, the people web (a kin, a friend and a rival per named hero among their neighbours, membership in the Realm that holds their home, a favour owed inside their faction, secrets counted per hero) and, since THR-1654, one notable per settlement with a holding, an old quarrel and a secret or favour tied to a decider — each behind a named constant in `src/data/worldgen-living-constants.ts`, so the economy phases, the toll and the tithe, the motive gate and the leverage cells have objects to read before any undertaking makes one.',
    // Keyed on the edges the seeder writes, not on the seeder: what crosses this
    // boundary is the graph the starting world holds — a lane, a holding, a possession,
    // a quarrel, a mark, a command — and every consumer reads those edges without
    // knowing who wrote them. `seedLivingWorld` itself is the writer, named in the intent.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['trades_with', 'owns', 'possesses', 'hostile_to', 'knows_secret_of', 'commanded_by'],
      module: 'src/engine/seedLivingWorld.ts',
    },
    writeSites: [
      'src/engine/seedLivingWorld.ts',
      'src/engine/worldSeed.ts',
    ],
    readSites: [
      'src/engine/tradeRouteOps.ts',
      'src/engine/holdingIncome.ts',
      'src/engine/undertakingMotive.ts',
      'src/engine/socialLeverage.ts',
      'src/engine/armySupply.ts',
      'src/engine/strategicActionCandidates.ts',
    ],
    verifiedLive: {
      date: '2026-09-08',
      evidence:
        'THR-1437. `npm run census:seeded-world` on medium at tick 0, seed 42 · 99: spotlight mortals 21 · 21 (18 protagonists + 3 captains; was 14 · 14), route identity nodes 6 · 6 (was 0), armies 5 · 5 (was 2), `owns` 8 · 4 (was 0), `possesses` 23 · 21, `hostile_to` 16 · 14 (was 0), `knows_secret_of` 1 · 2 (was 0), Standing objects 72 · 72 (was 56 · 59). Determinism, the round-robin equivalence and the rivalry-not-grudge reading of a seeded quarrel are pinned in `seedLivingWorld.test.ts` (12) on a generated small world; `mintRouteIdentity.test.ts` pins one identity node per lane. Tick cost (`measure:tick-cost`, medium, steady ms/tick): seed 42 80 → 91, seed 99 98 → 130 after the protagonist band stepped down to 14–20 under the plan’s +25% criterion (18–24 measured 101 · 136).',
    },
  },
  {
    id: 'worldgen-ties-reach-ambition-and-grief',
    producerSystem: WORLDGEN,
    consumerSystem: AMBITIONS,
    intent:
      'Every named hero starts with a kin, a friend and a rival among their neighbours (`seedLivingWorld.seedTies`, both directions, stamped `origin: worldgen`), and the systems that read ties by basis see them: ambition selection scores `bondModifiers` through one alias table (`src/data/bond-basis.ts` — `lineage`, `heir` and `exile_kin` read as `kin`, `enemy` as `rivalry`), a dead hero’s grievance passes to the strongest tie (kin at 0.8), grief routes to bonds, and the binder casts tied mortals in each other’s scenes.',
    mechanism: {
      kind: 'edge-prop',
      symbols: ['relates_to'],
      module: 'src/engine/seedLivingWorld.ts',
    },
    writeSites: [
      'src/engine/seedLivingWorld.ts',
    ],
    readSites: [
      'src/engine/ambitionTick.ts',
      'src/engine/grievance/grievanceLifecycle.ts',
      'src/engine/grievance/undertakingOutcomeNode.ts',
      'src/engine/binding/binder.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1630. `Docs/audits/2026-09-25-living-world-data/readers/ties.ts` on medium, seed 42 · 99: person-to-person `relates_to` at t0 21 · 37 → 104 · 128, every seeded tie mutual and stamped (was 0 mutual, 0 between co-residents); kin 14 · 17 (was 0). Over 200 ticks, ambition re-evaluations scoring a seeded bond 3 · 3 (the new `bondsMatched` field on the assignment trace). `seededTies-generatedWorld.test.ts` (heavy) pins the kin → `protect_the_home` bond modifier and the kin heir on a generated world.',
    },
  },
  {
    id: 'seeded-notable-holds-a-local-agenda',
    producerSystem: WORLDGEN,
    consumerSystem: FACTIONS,
    intent:
      'Every settlement starts with one notable — its wealthiest-role resident, promoted by `seedLivingWorld.seedNotables` and stamped `notableOrigin: worldgen` — holding a Place, an old quarrel with the nearest decider (else the neighbouring notable) and a secret about or favour from a decider. The notable-agenda phase reads that stamp through `listLocalNotables` and launches feud, claim and rite agendas aimed at the notable’s own quarrel, holding and home, under `MAX_ACTIVE_LOCAL_AGENDAS`, counted apart from the leaders’ cap.',
    mechanism: {
      kind: 'function',
      symbols: ['listLocalNotables', 'selectLocalAgendaTarget', 'NOTABLE_ORIGIN_WORLDGEN', 'MAX_ACTIVE_LOCAL_AGENDAS'],
      module: 'src/engine/notableAgendas.ts',
    },
    writeSites: [
      'src/engine/seedLivingWorld.ts',
      'src/data/worldgen-living-constants.ts',
    ],
    readSites: [
      'src/engine/notableAgendas.ts',
    ],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        'THR-1654. `Docs/audits/2026-09-25-living-world-data/readers/notables.ts` on medium, seed 42 · 99, same-session A/B: settlements with no resident holding an ambition, quarrel, secret or favour at t0 37/47 · 53/67 → 0; seeded notables 47 · 67 (one per settlement); local agendas launched by t150 11 · 11 (`notable.agenda_launched` with `local: true`); ms/tick t21–200 within +6.4%, deciders at t200 19 → 19 · 20 → 21. `seedLivingWorld.test.ts` pins one notable per settlement and zero storyless settlements on a generated world; `notableAgendas.test.ts` pins the roster, each family’s target and the separate cap.',
    },
  },
  {
    id: 'seeded-notable-reaches-the-settlement-page',
    producerSystem: WORLDGEN,
    consumerSystem: NARRATIVE,
    intent:
      'The settlement page names who matters there: `settlementNotable.getSettlementNotable` finds the living, resident seeded notable (`notableOrigin: worldgen`) and reads the edges `seedNotables` wrote — `owns` (Holds), `hostile_to` with cause `old_quarrel` (At odds with), an unrevealed `knows_secret_of` (Knows something about, gated on the player knowing the notable at `known`+) and a live incoming `owes_favor` (Is owed a favour by) — as structured clauses. `LocationView` lifts the notable to the top of Inhabitants with a notable chip and one sentence built from those clauses; `window.__DEBUG.getSettlementNotable` returns the same object.',
    mechanism: {
      kind: 'function',
      symbols: ['NOTABLE_ORIGIN_WORLDGEN', 'getSettlementNotable'],
      module: 'src/engine/settlementNotable.ts',
    },
    writeSites: [
      'src/engine/seedLivingWorld.ts',
    ],
    readSites: [
      'src/engine/settlementNotable.ts',
      'src/engine/views/subjects/placeRows.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        'THR-1655. `settlementNotable.test.ts` pins the four clauses, the knowledge gate on the secret and the dropped clause for a dead or spent edge; `whoMattersHere.test.tsx` renders the sentence. Browser evidence on `?view=game&seeded&size=medium` at 1920×1080: The Bone Coast (`loc_7`) shows "notable Remnant · Holds Counting House. At odds with Saiwia.", and `await window.__DEBUG.getSettlementNotable(\'loc_7\')` returns exactly those two clauses with `secretWithheld: true` (the player does not know Remnant). All 12 settlements probed had a notable with holds + at_odds_with.',
    },
  },
  {
    id: 'seeded-ties-never-graduate',
    producerSystem: WORLDGEN,
    consumerSystem: 'Agent Lifecycle',
    intent:
      'A tie seeded at worldgen never makes a decider: `phaseNpcGraduation` counts only `relates_to` edges whose `origin` is not `worldgen` toward `SPOTLIGHT_MIN_EDGES`, so the people web adds edges without widening the deciding headcount (THR-1592 measured +87–115% tick cost when dense seeded ties crossed the threshold). Ties earned in play still count.',
    mechanism: {
      kind: 'edge-prop',
      symbols: ['worldgen'],
      module: 'src/engine/npcGraduation.ts',
    },
    writeSites: [
      'src/engine/seedLivingWorld.ts',
    ],
    readSites: [
      'src/engine/npcGraduation.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1630. `npcGraduation.test.ts` pins both arms (a notable with SPOTLIGHT_MIN_EDGES worldgen ties stays notable; the same ties unstamped graduate). Same-session 200-tick runs, medium: deciders at t200 seed 42 · 99 base 22 · 21, after 21 · 21.',
    },
  },
  {
    id: 'god-reads-mortal-intention',
    producerSystem: 'Intelligence, Knowledge & Familiarity',
    consumerSystem: NARRATIVE,
    intent:
      'The god reads what a mortal is set on — the ambition and the work it heads toward — through one rule everywhere: having watched them, or a followed mortal’s mark on them, or a followed network’s people near them. A mortal’s intelligence work counts as the god’s own knowledge, so running a ring or digging up a secret changes what the player can see on a sheet; and a secret work (the plot) is never read by watching alone.',
    mechanism: {
      kind: 'function',
      symbols: ['canReadIntention', 'readIntentionFromCard', 'intentionRead', 'INTENTION_KNOWLEDGE_TIER', 'SECRET_CELL_IDS'],
      module: 'src/engine/intentionReading.ts',
    },
    writeSites: [
      'src/engine/intentionReading.ts',
      'src/data/intention-reading-constants.ts',
      'src/types/agentKnowledge.ts',
    ],
    readSites: [
      'src/components/Game/hooks/useAgentInteraction.ts',
      'src/engine/views/subjects/personRows.ts',
      'src/engine/foreshadowing/encounterForeshadowing.ts',
      'src/engine/agentDetail.ts',
      'src/debug-bridge.ts',
      // THR-1926 — the Crossroads lean is placed only on a readable mortal.
      'src/engine/crossroadsActions.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        'THR-1433. `canReadIntention` is the one predicate: familiarity at `INTENTION_KNOWLEDGE_TIER` (skipped for a secret cell), a followed mortal’s unrevealed `knows_secret_of` mark, a followed network’s living member within `NETWORK_READ_REACH_HEXES`. The hook stamps the live answer on the card (`intentionRead`) and builds the intention line; the Overview tab renders it with the door in the tooltip; the Journey and Chronicle ambition gates and the thread-card foreshadowing tooltip call the same rule. Non-vacuous by `src/engine/__tests__/intentionReading.test.ts` (each door falsified at its owning layer — out of reach, unfollowed leader, revealed mark, the plot at `transparent`), `src/components/Game/tabs/__tests__/OverviewTabIntention.test.tsx` (the line renders through each door and not at all when closed) and the browser proof on the closing PR (`__DEBUG.followAgent` + `__DEBUG.spawnMark` on a stranger, `__DEBUG.canReadIntention`).',
    },
  },
  {
    id: 'undertaking-outcomes-cast-omens',
    producerSystem: AMBITIONS,
    consumerSystem: OMENS,
    intent:
      'A mortal’s work casts omens: a razing, a seizure, a killing or a curse done by mortal hands becomes a portent the world carries — a chronicle line and a pressure on what happens next near the place — instead of the foreshadowing layer reading only the doom clock and the god’s own weather.',
    mechanism: {
      kind: 'event',
      symbols: ['undertaking_outcome', 'castUndertakingPortent', 'portendedTick', 'OMEN_UNDERTAKING_LOOKBACK_TICKS'],
      module: 'src/engine/phaseOmenAgenda.ts',
    },
    writeSites: [
      'src/engine/grievance/undertakingOutcomeNode.ts',
      'src/engine/strategicActionLifecycle.ts',
    ],
    readSites: [
      'src/engine/phaseOmenAgenda.ts',
      'src/data/game-config.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        'THR-1432. `castUndertakingPortent` (phase 1.7, last step) weighs every `undertaking_outcome` node within `OMEN_UNDERTAKING_LOOKBACK_TICKS` by its `harmMagnitude` × `OMEN_UNDERTAKING_WEIGHT_BY_HARM` × the attention term (`OMEN_UNDERTAKING_FOLLOWED_WEIGHT` when the god follows the culprit or the victim), casts the top one as an `EmittedOmen` carrying `provenance.outcomeNodeId` and the deed in words, stamps the node `portendedTick`, and appends a `narrative` chronicle event. Non-vacuous by `src/engine/__tests__/phaseOmenAgenda.undertakingPortent.test.ts` (nodes written by the real writer `createUndertakingOutcomeNode`; lookback, attention in both directions, victim follow, heavier harm, once-only, one-per-tick, seeded tie) and `src/engine/__tests__/undertakingPortent.live.test.ts` (heavy lane: seed 42 medium, a destroy × Location started through the review lever completes and the next tick’s `state.emittedOmens` names its node). Headless CLI run recorded on the ticket.',
    },
  },
  {
    id: 'calling-derivation',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: NARRATIVE,
    intent:
      'A mortal has a readable name for what they do — Trader, Reaver, Mender — that follows their deeds rather than a stat, and every surface that names them says the same word.',
    mechanism: {
      kind: 'property',
      symbols: ['calling', 'callingTitleKey', 'callingSinceTick', 'recomputeCalling', 'getCallingPresentation', 'calling_change'],
      module: 'src/engine/calling.ts',
    },
    writeSites: [
      'src/engine/calling.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/orchestrator.ts',
    ],
    readSites: [
      'src/engine/strategicPresentation.ts',
      'src/engine/agentDetail.ts',
      'src/components/Game/ThreadsPanel.tsx',
      'src/engine/views/subjects/personRows.ts',
      'src/components/Game/debug/DebugTabContent.tsx',
    ],
    verifiedLive: {
      date: '2026-09-02',
      evidence:
        'THR-1299 slice 5. `recomputeCalling` runs at three event sites — ambition assignment/completion/abandonment (`ambitionTick.ts`), undertaking completion (`strategicActionLifecycle.ts`), reach tier promotion (`orchestrator.ts`) — never per tick, and writes the title onto the agent node behind a two-gate hysteresis (`CALLING_MIN_HOLD_TICKS`, `CALLING_SCORE_MARGIN`). Every reader goes through `getCallingPresentation`, which falls back to the persisted `behaviorFamily`’s seed title, so the four former family render sites swapped in one edit. Non-vacuous by `src/engine/__tests__/calling.test.ts` (deterministic argmax, each hysteresis gate shown to block a change that would otherwise fire and to admit one past both, the legacy map total over `BehaviorFamily`) and by `npm run telemetry:calling`, the narratable-band instrument recorded on the closing PR.',
    },
  },
  {
    id: 'decision-board-shadow-telemetry',
    // Producer is the decision pipeline (phase 2b, ENCOUNTERS); the consumer named
    // here is the subsystem whose go-live this telemetry gates, not the module that
    // physically reads it — the balance rollup and the CLI block are the read sites
    // below, and "Balance telemetry" is not a game subsystem the registry knows.
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'One ranking now decides what a mortal does with a free tick — encounter, undertaking, or nothing — and every decision it makes is on the record beside the encounter scorer’s own pick, so the decision mix the census gates is measured from behaviour rather than asserted (the shadow week that preceded the cutover was judged from the same trace, THR-1349).',
    mechanism: {
      kind: 'event',
      symbols: [
        'decision_board_comparison',
        'decision_board_error',
        'shadowWinnerFamily',
        'shadowWinnerId',
        'shadowAgreement',
        'ambitionBoost',
      ],
      module: 'src/engine/decisionBoard.ts',
    },
    writeSites: [
      'src/engine/phaseAgentDecision.ts',
    ],
    readSites: [
      'src/engine/balanceTelemetry.ts',
      'src/engine/balanceSummary.ts',
      'scripts/cli.ts',
    ],
    // Live from day one, unlike its sibling above: the consumer is the balance
    // rollup and the CLI block, both of which exist and both of which were read
    // to produce the gate verdict below. Nothing here waits on a later doc.
    verifiedLive: {
      date: '2026-08-29',
      evidence:
        'THR-1302 re-ran `npm run census:undertakings` (seeds 42 + 99 × 150 ticks, medium) with the ambition-centrality term in place: the cutover gate now PASSES on BOTH seeds — 42 at undertaking 17.4% / encounter 63.8% / idle 18.8%, 99 at 13.7% / 75.2% / 11.1%, both inside [0.10, 0.35]. The mode nonetheless stays `shadow`; flipping it is THR-1301\'s call, not this row\'s. Supersedes the 2026-08-27 evidence (42 at 11.9% PASS, 99 at 4.1% FAIL), which had already gone stale under work that landed between the two runs — the census was green on both seeds BEFORE THR-1302 touched anything, so nothing here should be read as this term having closed that gap. The payload gained `ambitionBoost`: `desireMultiplier` varied throughout the shadow period while one of its two factors was a frozen constant, and no channel carried the factor, so the telemetry could not have shown it. decisionBoardLiveness.test.ts now pins that input directly (65/959 seed-42 and 110/1713 seed-99 undertaking rows score 0, p25 != p50 on both) rather than only the product it disappears into.',
    },
  },
  {
    id: 'mentorship-rides-undertaking-checkpoints',
    producerSystem: 'Strategic Projects & Control',
    consumerSystem: AMBITIONS,
    intent:
      'A mentorship is a relationship that a piece of work drives. Folding it onto the undertaking checkpoint means the bond moves when the teaching actually goes well or badly, instead of a second phase inferring how it went from the leftovers of a first one.',
    // Keyed on the edge, not on the functions: the durable thing crossing the
    // boundary is the `mentors` edge and its `undertakingId` back-reference. A
    // function-keyed row would have named symbols that live in exactly one module,
    // which is a call, not an interface.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['mentors', 'undertakingId'],
      module: 'src/engine/mentorshipUndertaking.ts',
    },
    writeSites: [
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/mentorshipUndertaking.ts',
    ],
    readSites: [
      'src/engine/graphQueries.ts',
    ],
    // The retired producer was phase 2.33 reading phase 2.32's `activeInitiative`
    // record; both are deleted (THR-1292 §3) and the `mentors` edge now carries
    // `undertakingId` rather than `initiativeId`.
    verifiedLive:
      'mentorshipUndertaking.test.ts (30 tests) covers eligibility, bootstrap, band-driven bond drift, milestone seeds, separation, divine sever and both terminal verdicts; a 150-tick seed-42 CLI run produced live `mentors` edges and one completed `strategic_train_apprentice`. **That CLI half is no longer reproducible as written (THR-1403):** the template keeps its definition — `MENTORSHIP_TEMPLATE_ID` drives the bootstrap and the terminal arcs from `strategicActionLifecycle` — but it was removed from every `strategicProfile`, because mentorship is its own initiative rather than a verb × object cell, so nothing starts one until that start path lands. The tests above still drive the whole edge.',
  },
  {
    id: 'binder-mint-valve',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Agent Lifecycle',
    intent:
      'When an undertaking needs a person the world does not have, that person is born the way every other mortal is born — through the lifecycle’s one-per-tick gate — instead of appearing on the spot. An unmetered spawn path is how a large map reached ~1010 agents by tick 72 (THR-814/THR-162), and the budget is what stops the binder becoming a second one.',
    // Keyed on the queue, not on `mintInhabitant`: the durable thing crossing the
    // boundary is `strategicState.mintQueue` and the budget that drains it. The
    // birth function is one module's business; the valve is the interface.
    mechanism: {
      kind: 'state-field',
      symbols: ['mintQueue', 'drainMintQueue', 'BINDER_MINT_BUDGET_PER_TICK', 'binder_mint'],
      module: 'src/engine/binding/mintInhabitant.ts',
    },
    writeSites: [
      'src/engine/binding/mintInhabitant.ts',
    ],
    readSites: [
      'src/engine/agentLifecycle.ts',
    ],
    // Promoted at THR-1321, on a measurement rather than on the bind pass having
    // shipped. The old note here said "nothing *enqueues* yet — the bind pass is
    // slice 4". Slice 4 landed, and the path still travelled nowhere: requests were
    // enqueued onto `strategicState.mintQueue` and the whole object was then
    // discarded by `advanceStrategicProjects`, which rebuilt `strategicState` as a
    // literal naming only `projects`/`controls`/`history`. The valve drained an
    // always-empty queue every tick and reported no births, so the row would have
    // read LIVE off symbol presence while no mortal had ever been born through it —
    // exactly the false-promotion the downgrade-only rule exists to refuse.
    verifiedLive:
      'Controlled arm, CLI seed 42 / medium / 150 ticks, counting `generatedBy === "undertaking_binder"` actors: `origin/main` → 0, post-fix → 42, each carrying `mintedForProjectId` and placed at a named location (e.g. `mint_proj_strategic_recruit_warband_ind_7_28_recruit`, role `mercenary`, at Ardenmor Keep). Two distinct templates feed it (`strategic_recruit_warband`, `strategic_chart_the_wilds`), so the row is not one template deep. The 0 arm is the load-bearing half: it shows the valve had never fired in a live simulation before this, which no symbol grep could have detected.',
  },
  {
    id: 'undertaking-creation-effects',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'A long work now puts things into the world as it runs rather than only at completion: an advancing checkpoint builds what the step earned, an at-cost one builds the cost besides, and a critical failure builds the disaster. A person the work must keep is born through the mint valve; a face that exists for one scene is written by the encounter support bundle’s own walk-on writer, which this contract shares rather than copies. Routing every spawn through the valve would spend the one-per-tick birth budget on faces; copying the node shape instead is how the two writers drift.',
    // Keyed on the shared writer, not on the band table: the durable thing crossing
    // the boundary is that an undertaking and an encounter make a walk-on the same
    // way. The banding is one module's business.
    mechanism: {
      kind: 'function',
      symbols: ['materializeWalkOnActor', 'applyCreationEffects', 'selectCreationBand'],
      module: 'src/engine/encounterSupportBundle.ts',
    },
    writeSites: [
      'src/engine/binding/creationEffects.ts',
      'src/engine/strategicActionLifecycle.ts',
    ],
    readSites: [
      'src/engine/encounterSupportBundle.ts',
      'src/engine/strategicGraphOps.ts',
      'src/engine/binding/mintInhabitant.ts',
    ],
    // UNVERIFIED-OK rather than LIVE: both halves are real and tested — the walk-on
    // writer has two callers today and the encounter half is exercised on every
    // seeded run — but no shipped template declares `creationEffects`, so the
    // undertaking half travels no path the simulation takes. Doc 2 authors the first
    // band table; the emptiness pin in `creationEffects.test.ts` fails when it lands.
    deferralTicket: 'THR-1297',
  },
  {
    id: 'undertaking-remote-anchor',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: 'Ambitions & Undertakings',
    intent:
      'A work done *through* others — a garrison established, supply lines raided — must reach the site through something its owner actually commands, and is not offered at all when nothing is there. Refusing at proposal is the `no_eligible_apprentice` doctrine: an undertaking nobody can foot is not a decision, and starting one only to stall it teaches the player their armies are decorative. The winning anchor joins the cast as `$anchor` must-persist, so severing an army is a named complication for everything it was footing.',
    // Keyed on the command edge, which is the thing actually crossing the boundary:
    // `commanded_by` runs army → commander, a direction three separate files carry
    // warnings about, so the helper is the single reader and every future anchor
    // source (networks, holdings) registers through it rather than beside it.
    mechanism: {
      kind: 'function',
      symbols: ['findRemoteAnchors', 'evaluateRemoteAnchorGate', 'commanded_by', 'no_remote_anchor'],
      module: 'src/engine/binding/remoteAnchor.ts',
    },
    writeSites: [
      'src/engine/armySpawning.ts',
    ],
    readSites: [
      'src/engine/binding/remoteAnchor.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/engine/binding/undertakingBindPass.ts',
    ],
    // UNVERIFIED-OK: the gate is wired into candidate generation and the `$anchor`
    // binding is exercised by test, but no shipped template declares `remote`, so it
    // refuses nothing today. That scoping is deliberate and measured — gating on
    // distance alone (THR-1296 §6 as written) took `trades_with` formation to zero in
    // the 120-tick smoke and seven doom-identity tests with it (impediment #842).
    deferralTicket: 'THR-1297',
  },
  {
    id: 'world-object-registry',
    producerSystem: 'Agent Lifecycle',
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'Every kind of thing the world keeps has one name, in game words, and one registered shape — a node type (or edge type, or GameState slice) plus the subtype the game names — so a system that mints one and a system that targets one agree on what it is without reading each other. The registry derives the node schema that dev-mode addNode checks (an unregistered value is named the tick it is first written, warn-once, never a crash), the contract test pins it against every union and every WorldRefKind, and the generator badges each kind from a two-seed census and fails by name on drift. Adding a kind, class or subtype is one PR: registry row, UL term, canon row (THR-1394).',
    ulTerms: ['World Object', 'Location', 'Place', 'Route', 'Area'],
    mechanism: {
      kind: 'function',
      symbols: ['WORLD_OBJECT_KINDS', 'validateNodeAgainstRegistry', 'getNodeSchema', 'locationClassOf', 'placeClassOf'],
      module: 'src/data/world-objects.ts',
    },
    writeSites: [
      'src/data/world-objects.ts',
    ],
    readSites: [
      'src/types/nodeSchema.ts',
      'src/engine/graph.ts',
      'scripts/generate-world-objects.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-03',
      evidence:
        "THR-1394 slice 1. The registry claims every NodeType, every LocationSubtype (each in exactly one of seven Location classes, or the Route identity subtype), every SUBLOCATION_TYPE_CATEGORY id (as a Place class member), and every non-reserved WorldRefKind; src/data/__tests__/worldObjects.test.ts pins each claim against the union itself through the anchor catalog's parser, never a copy, and runs a 20-tick seed-42 small world through validateNodeAgainstRegistry asserting zero unregistered values. The write-time guard is wired in WorldGraph.addNode behind import.meta.env.DEV and WORLD_OBJECT_VALIDATION_ENABLED, warn-once per (type, value) per world (reset in initializeGameState), WORLD_OBJECT_THROW_ON_UNKNOWN consulted. The first census (seeds 42 + 99, medium, tick 30) found one unregistered value — actor actorType=group, the group kinds had been registered on a key the writers do not use — and five phantom content target names (market, port, trading_post in three packs and the cells' FOUND_SITE_RULE; fortress and construction_site in ambition-templates), all fixed in the same PR; --check is green at zero drift.",
    },
  },
  {
    id: 'content-query-one-resolver-engine-and-gate',
    producerSystem: 'Attachments, Items & Possessions',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'Content names content by kind and tags rather than by literal id, and exactly one resolver answers — so the engine that pays out a prize and the gate that swears the prize exists cannot disagree about what a filter matches. The reward pool is the first consumer, moved onto the resolver under a byte-identical shared-path test; the condition pool is the second. The gate calls resolveContentQuery rather than mirroring it, which is the failure this contract exists to prevent: a gate that re-states the runtime rule agrees only while someone keeps checking (THR-1487, slice 3 of THR-1481).',
    ulTerms: ['Content Query', 'Content Object', 'Content Tag'],
    mechanism: {
      kind: 'function',
      symbols: [
        'resolveContentQuery',
        'drawFromContentQuery',
        'contentQueryHasCandidates',
        'graphContentCatalogs',
        'nodeContentCatalogs',
        'traceContentQuery',
        'CONTENT_QUERY_MAX_CANDIDATES',
      ],
      module: 'src/engine/contentQuery.ts',
    },
    writeSites: [
      'src/engine/contentQuery.ts',
      'src/engine/contentCatalogView.ts',
    ],
    readSites: [
      'src/engine/rewardPool.ts',
      'src/engine/nudgeGrantLiveness.ts',
      'src/data/undertaking-objects.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-13',
      evidence:
        "THR-1487 slice 3. The shared-path test (src/engine/__tests__/contentQuerySharedPath.test.ts) runs the resolver and a frozen copy of the pre-change predicate over every shipped RewardPoolRecipe and asserts identical candidate sets - 14 arms green, and falsified by swapping the ALL-of tag rule for ANY-of, which reddens the corpus sweep with named divergences (encounter.forbidden_tome possession: legacy 5 vs resolver 32). The frozen predicate is a deliberate duplicate: getCandidateNodes now calls the resolver, so importing it would compare the resolver to itself. The condition pool is compared the same way at both tier caps and both tags. Coverage finding, recorded because it is the reason the gate needed generalising at all: the old sweep walked only the reward_draw effect, which is 1 recipe in the corpus, while the step route carries 481 - and widening to both surfaced 16 step-route recipes that promise a prize and draw nothing, grandfathered in CONTENT_QUERY_RETROFIT_PENDING with a ratchet that fails in both directions. THR-1496 repaired all 16, emptied the ratchet and deleted it together with the grandfathered report arm, so the gate is now simply fatal on both routes; it also added a direct assertion that every categoryWeights key is a real AttachmentCategory, a defect shape the empty-pool question cannot see (9 shipped sites, only 4 of them visible to the pool gate). Traces content.query_resolved / content.query_empty fire at reward_draw, step_reward_pool and condition_pool; window.__DEBUG.queryContent and the CLI query command answer the plan's worked example against a live world."
    },
  },
  {
    id: 'content-objects-registry',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Attachments, Items & Possessions',
    intent:
      'Every kind of authored content the game hands out has one name, in game words, and one registered home — the catalogs that hold it, the id prefixes its entries carry, the world object a granted entry becomes, and the machine gate that validates it — so an authoring agent and a runtime reader agree on what a piece of content IS without reading each other. The sibling of the world-object registry: that one says what the engine mints, this one says what a person writes, and instantiatesAs is the one-way join. Slice 1 of THR-1481 adds vocabulary and guards only; the tag vocabulary (slice 2) and the content query that lets content name content by kind and tags instead of by rotting literal id (slice 3) are what the registry exists to carry. Adding a kind is one PR: registry row, loader entry, UL term, canon row (THR-1485).',
    ulTerms: ['Content Object', 'Content Tag', 'Content Query'],
    mechanism: {
      kind: 'function',
      symbols: ['CONTENT_OBJECT_KINDS', 'CONTENT_CATALOGS', 'entriesOfKind', 'contentKindsForId', 'contentKindsForWorldObject', 'SHARED_ID_PREFIXES'],
      module: 'src/data/content-objects.ts',
    },
    writeSites: [
      'src/data/content-objects.ts',
      'src/data/contentCatalogs.ts',
    ],
    readSites: [
      'scripts/generate-content-objects.ts',
      'scripts/cli.ts',
      'src/debug-bridge.ts',
      'src/data/__tests__/contentObjects.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-12',
      evidence:
        "THR-1485 slice 1. Twelve kinds claim 1138 entries across 32 catalogs; src/data/__tests__/contentObjects.test.ts pins nine claims against the real catalogs (never a fixture) and each was falsified once: every catalog id is claimed by a kind (break a prefix -> 206 unclaimed); a shared catalog's kinds have disjoint prefixes (give the condition kind the item's anomaly catalog -> named); a shared prefix is declared with a reason; every catalog module+export exists and is wired into the loader both ways; every ulTerm resolves to a real UL heading; owningSystem is a verbatim subsystem name; instantiatesAs is a registered world-object kind; every content-status world-object row points back; every projection names a field entries carry. That last guard caught two registry errors on its first run - items declare sphereAffinity but 0 of 134 entries carry it, and an omen's sphere is nested under sphereTrigger on 6 of 44 tracks - both recorded as seams rather than papered over. npm run generate-content-objects:check is green at zero drift and exits 1 when a prefix is broken. No engine path reads the registry yet: this contract is the vocabulary, and slice 3's resolver is its first runtime consumer."
    },
  },
  {
    id: 'content-tag-vocabulary',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Attachments, Items & Possessions',
    intent:
      'Every word an author may hang on a piece of content comes from one closed list, so a query can ask for content by what it IS rather than by its id. Five axes: form and family authored, reach and sphere derived from REACH_DOMAINS and SPHERE_NAMES so a ninth reach appears in the vocabulary the day it is added, polarity the two words the condition proxy-event classifier already reads. Where a kind declares a typed projection field the tag is derived and never authored, and an authored tag contradicting its projection fails. The corpus held 153 spellings, 62 of them worn by one or two entries and read by nothing; a query written against that matches whatever the last author typed, which is why the list is closed and why adding to it is a design-session decision rather than a keystroke (THR-1486).',
    ulTerms: ['Content Tag', 'Content Object'],
    mechanism: {
      kind: 'function',
      symbols: ['CONTENT_TAGS', 'isContentTag', 'axisOfContentTag', 'contentTagsOnAxis', 'contentTagTooltipId', 'effectiveTags', 'authoredTags', 'projectedTags'],
      module: 'src/data/content-tags.ts',
    },
    writeSites: [
      'src/data/content-tags.ts',
      'src/data/content-eval/contentTagRetrofitPending.ts',
    ],
    readSites: [
      'src/data/content-eval/attachmentContract.ts',
      'src/engine/tooltipResolver.ts',
      'src/engine/contentCensus/adapters.ts',
      'src/components/Codex/CodexTagFilter.tsx',
      'src/engine/views/subjects/itemRows.ts',
      'scripts/generate-content-tag-catalog.ts',
      'scripts/check-attachment.ts',
      'src/data/__tests__/contentTags.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-12',
      evidence:
        "THR-1486 slice 2. 96 tags seated (8 reach + 12 sphere derived, 2 polarity, 74 authored) against 153 spellings measured in the registry's own catalogs: 16 bare spellings rewritten with their #, 63 removed from their entries under the seating rule (>=1 runtime reader OR >= CONTENT_TAG_MIN_BEARERS bearers), the rest moved onto the derived axes. contentTags.test.ts pins every claim against the real catalogs and each arm was falsified: an unseated tag on starter_iron_blade fails by name in both the test and check:attachment; a ratchet entry that passes is reported STALE by both; dropping a family tag from companion.wayfarer fails required_axes. check:attachment -- --all is green over 224 entries across the six attachment kinds. The ratchet is empty, which is what let ArtifactTemplate/CompanionTemplate/AgreementRewardTemplate/SpellTemplate tags tighten to readonly ContentTag[]. The census adapters moved off dominantReachFromEffects onto the tag axis — the derivation disagreed with the author's own tag on 9 of 106 attachments, 3 of 5 spells and 6 of 33 conditions, which is what closes THR-477 in favour of authoring; the 18 entries that had a reach only by derivation were authored at the migration. censusTag kept its scale half (132 of 193 literals carried scale and nothing else, and contentCensus/matrix.ts reads it) against the plan's call to retire the field outright.",
    },
  },
  {
    id: 'appointment-pulls-agent-movement',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Movement & Colocation',
    intent:
      'An encounter ending can bind a mortal to a place by a time (THR-1479). The seed carries an `appointment` block — place, due tick, window, counterparty, missed branch — and the decision phase reads it every tick: slack (due − now − travel) is priced by the movement graph, the mortal *leans* toward the place through a second additive term on the relocation channel while the slack is inside the horizon, and *departs* through a journey candidate scored by `scoreMovementCandidate` and queued through the ordinary `initMovementState` writer once the slack falls under their leave margin (a formula over `courage_prudence` and `loyalty_ambition` that can go negative, so a Renegade chooses to miss). No second movement path; if the board outvotes the promise, `appointment_regime` traces it and nothing is forced. Registered LEAKED-with-ticket at filing: slice 1 lands the primitive and its first user; slice 2 (THR-1518) lands the census that proves a seeded run actually pulls a mortal — the reachability row, proven by a census hit rather than by a gate that reads the code (the THR-1497 lesson).',
    ulTerms: ['Appointment', 'Encounter Seed'],
    mechanism: {
      kind: 'function',
      // `agentAppointmentSeeds` is the planter's hook into the module (THR-1524):
      // encounterAftermath.ts reads the mortal's standing appointments through it
      // before it writes the seed, so the write site names a symbol it actually
      // carries. Without it the Tier-2 grep found no declared symbol at the write
      // site and classified the row LEAKED — which the badge pin had been masking.
      // THR-1519 factored the plant into `plantAppointmentPromise` — the one planter
      // both write sites call (the aftermath after binding its sentinels, the
      // undertaking lifecycle after resolving the work's site), so the symbol the
      // write sites carry is now the planter itself.
      symbols: ['plantAppointmentPromise', 'agentAppointmentSeeds', 'resolveAppointmentContext', 'computeAppointmentPull', 'appointmentRegime', 'computeAppointmentSlack'],
      module: 'src/engine/appointments.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts', 'src/engine/strategicActionLifecycle.ts'],
    // THR-1686: company travel asks the waiting hold per member (`holdsWaitingMemberAtPlace`).
    readSites: [
      'src/engine/encounterScoring.ts',
      'src/engine/phaseAgentDecision.ts',
      'src/engine/groups/groupMovement.ts',
      'src/engine/__tests__/appointments.test.ts',
      'src/engine/__tests__/undertakingAppointmentPayoff.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1524 — the census HIT. Shipped by THR-1479 with unit and evaluator tests (appointments.test.ts, encounterSeeding-appointment.test.ts) and one authored user (the Crossroads bargain); THR-1518 proved the mechanics on a seeded world through `check:encounter-live` (present → kept at tick 136, the Full Moon Collection spawning at the place; a twin world absent → missed at tick 149, the promise broken) and then MEASURED the reachability row UNREACHED on every seed — the Crossroads fired once in 1000 ticks and the mortal refused. Two content defects on the parent, both fixed in vertical-slice.ts: (1) `settings: [wayside]` alone is camp | oasis | wilderness, 8 of 974 locations on seed 42 / medium and 5.5% of mortal-ticks (urban 50%, rural 37%, ruin 2.3%, sampled every 10 ticks over 200) — none of the four wayside-only slice encounters fired in 200 ticks; the Crossroads now registers at rural + ruin + wayside with an opening per class. (2) `motivations: [tradition_novelty]` named the fork axis, and `computeDesireScore` sums the SIGNED profile value, so the board handed the scene to Archivists (positive pole, who refuse) and floored Heretics (negative pole, the planting arm) at MINIMUM_DESIRE — 34 of 65 profiled mortals lean novelty and none ever met him; selection moved to the Eye axis (`revelation_discretion`, the scene\'s own reach) and the fork stays on tradition. `npm run check:content-model-census -- --ticks 200 --seed 42 --map medium` now prints `Reachability: HIT` — parents fired 3, 2 planted, 0 kept, 0 missed; seed 99 / 200 ticks: 11 firings, 7 planted, one kept (the Full Moon Collection fired from the kept arm, `spawnedFromSeedId` set); seed 7 / 200 ticks: see the THR-1524 status fragment. Pinned by vertical-slice.test.ts (THR-1524 block): a slice fork whose planting arm is the negative pole may not name that axis in `motivations` — restoring the old axis fails it (falsified 2026-09-22) — and the Crossroads registers past wayside. Not a gate that reads the code: the census counts the seed off `pendingEncounterSeeds` per tick.',
    },
  },
  // -- Appointments -> the decision board (THR-1686, seeded things stay alive, re-plan after S3)
  // What this row makes impossible: a named discount (`APPOINTMENT_OVERRUN_DISCOUNT`) that
  // scaled `finalScore` only, which the live board never reads — a promise that did nothing.
  {
    id: 'appointment-discount-reaches-board',
    producerSystem: ENCOUNTERS,
    consumerSystem: AMBITIONS,
    intent:
      'A mortal leaning toward an appointment discounts every encounter that would outlast the slack, and the discount reaches the unified decision board, where the choice is made: the regime stamps `appointmentDiscount` on the candidate and `scoreUnifiedBoard` multiplies it into the entry score beside the arrival commitment. `APPOINTMENT_DISCOUNT_ON_BOARD = false` restores the board exactly.',
    ulTerms: ['Appointment', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['appointmentDiscount', 'rerankForAppointmentRegime', 'APPOINTMENT_DISCOUNT_ON_BOARD'],
      module: 'src/engine/appointments.ts',
    },
    writeSites: ['src/engine/appointments.ts', 'src/engine/phaseAgentDecision.ts'],
    readSites: ['src/engine/decisionBoard.ts'],
    verifiedLive: {
      date: '2026-10-03',
      evidence: 'THR-1686. `leadSurveyKeptVisit.test.ts`: the leaning rerank stamps `appointmentDiscount = APPOINTMENT_OVERRUN_DISCOUNT` on an overrunning candidate only, and a board entry carrying it scores exactly valuePerTick × discount and loses to an undiscounted rival it would otherwise beat. Census `readers/lead-survey-arms.ts` (medium, 300 ticks, output/lead-survey-arms-2026-10-03-thr1686.json): the discount reached `decision_board_comparison.boardTop` on 3 decisions on seed 99 and on seeds 1, 2, 3 and 7 (1 · 1 · 3 · 3), and on seeds 42 · 99 · 4 · 8 arms p12 (part 3 off) vs all (on) kept 6 vs 7 visits — the discount does not lower kept visits (the plan’s keep condition).',
    },
  },
  // -- Ruins -> Intelligence: a spent lead becomes a known place (THR-1702)
  // What these rows make impossible: a `located` lead on a site no delve can enter that
  // its holder re-surveys forever — refreshed by every survey, refused by every visit.
  {
    id: 'found-lead-becomes-known-place',
    producerSystem: RUINS,
    consumerSystem: 'Intelligence, Knowledge & Familiarity',
    intent:
      'A `located` lead on a site whose delve road is `never` (a wonder, a plain worldgen ruin) has finished its climb: the next `phaseClueDecay` sweep writes the holder\'s `knows_of.foundTick` (created, or stamped on an existing edge), removes the lead and emits `ruins.lead_found`. The sheet\'s known places read `foundTick` as "found it", and the survey reader refuses `already_found` on a found never-site so the climb does not restart. `CLUE_SPENT_LEAD_ENDS_CLIMB = false` restores the old climb.',
    ulTerms: ['Lead', 'Clue'],
    mechanism: {
      kind: 'function',
      symbols: ['recordPlaceFound', 'isLeadSpent', 'phaseClueDecay', 'CLUE_SPENT_LEAD_ENDS_CLIMB'],
      module: 'src/engine/ruins/clueLifecycle.ts',
    },
    writeSites: ['src/engine/ruins/clueLifecycle.ts', 'src/engine/strategicGraphOps.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/data/undertaking-objects.ts'],
    verifiedLive: {
      date: '2026-10-06',
      evidence: 'THR-1702. `src/engine/ruins/__tests__/foundLeadsEndTheClimb.test.ts`: decay creates `knows_of { fromSurvey, convergedTick, foundTick }` for a located glowcap-hollow lead, removes the lead and emits `ruins.lead_found` (siteClass wonder, knowsOf created); an existing `knows_of` is stamped with its other properties untouched; a located elder-ruin lead is left for the delve; `collectKnownPlaces` reads "found it"; the reader refuses `already_found` both for a spent lead and for a found place with no lead. `foundLeadsKillSwitch.test.ts` pins the switch-off arm. Census `readers/lead-dead-ends.ts` (output/lead-dead-ends-2026-10-06-seed*.json): see the THR-1702 status fragment.',
    },
  },
  {
    id: 'lead-pass-reads-delve-road',
    producerSystem: RUINS,
    consumerSystem: AMBITIONS,
    intent:
      'The lead pass and the survey reader ask the ruins layer whether a held lead still has a rung to climb: `heldLeadRuinIds` leaves a spent lead out (no `leadPull`, no lead-pass survey), and `maybeSpawnSiteClue` does not refresh it. Both read `isLeadSpent` / `delveRoadOf`, the same rule delve admission reads as `delveRoadOf === \'now\'`.',
    ulTerms: ['Lead', 'Delve'],
    mechanism: {
      kind: 'function',
      symbols: ['delveRoadOf', 'isLeadSpent', 'heldLeadRuinIds'],
      module: 'src/engine/ruins/delveRoad.ts',
    },
    writeSites: ['src/engine/ruins/delveRoad.ts'],
    readSites: ['src/engine/strategicActionCandidates.ts', 'src/data/undertaking-objects.ts', 'src/engine/ruins/delveVariant.ts'],
    verifiedLive: {
      date: '2026-10-06',
      evidence: 'THR-1702. `foundLeadsEndTheClimb.test.ts`: `delveRoadOf` returns now / later / never on an elder ruin, a fresh and a settled mortal ruin, a worldgen `ruins`, a shipwreck and a healing spring; `heldLeadRuinIds` drops a located wonder lead and keeps a narrowed lead on the same wonder. The existing delve-admission tests (`delveVariant.test.ts`) pass unchanged through the `isDelvableRuin` wrapper.',
    },
  },
  {
    id: 'missed-appointment-breaks-agreement',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Secrets & Favors',
    intent:
      'A missed appointment breaks the promise it was made of (THR-1479). The planter writes an `owes_favor` edge carrying `properties.appointment` — a favour of a particular shape, a member of the world-object Agreement kind\'s `favor` class, no new type. When the window closes without the mortal on the place\'s hex, `evaluateEncounterSeeds` rewrites the seed into its missed branch, marks the edge `broken` (and `brokenTick`), writes an `appointment_missed` Event node with the reason (`absent`, `unreachable`, `chose_to_miss`, `place_lost`), and the missed sequel fires wherever the mortal stands. The sheet\'s Bonds row reads the broken favour (\"They owe … a meeting at … — broken\") until the reckoning\'s aftermath retires it; the favour expiry sweep skips appointment favours because their lifecycle is the seed\'s. Kept, the edge is removed — redeemed. Registered LEAKED-with-ticket at filing for the same reason as its sibling: the seeded-run census (slice 2, THR-1518) is what proves a miss happens in a real world.',
    ulTerms: ['Appointment', 'Agreement'],
    mechanism: {
      kind: 'function',
      symbols: ['breakAppointmentFavour', 'redeemAppointmentFavour', 'isAppointmentFavour', 'writeAppointmentEvent', 'plantAppointmentPromise'],
      module: 'src/engine/appointments.ts',
    },
    // THR-1519: the promise edge is written by `plantAppointmentPromise`, which the
    // aftermath and the undertaking lifecycle both call; the seeding site breaks it.
    writeSites: ['src/engine/encounterSeeding.ts', 'src/engine/encounterAftermath.ts', 'src/engine/strategicActionLifecycle.ts'],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/phaseSecretsFavors.ts',
      'src/engine/__tests__/encounterSeeding-appointment.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-22',
      evidence:
        'THR-1524 — flips with its sibling on the census HIT. Shipped by THR-1479 with the evaluator test proving kept redeems and missed breaks on a fixture world, and the sheet reads the broken favour; THR-1518 proved the miss on a seeded world through `check:encounter-live` (the mortal stood on another hex, `appointment_missed` written, the favour `broken`, the reckoning following). What was missing was a mortal on the live board planting a promise for the window to close on — the parent never reached them (see `appointment-pulls-agent-movement` for the two content defects and the numbers). After the fix `check:content-model-census -- --ticks 200 --seed 42 --map medium` prints `Reachability: HIT` (parents fired 3, 2 planted); seed 99 plants 7 in 200 ticks and keeps one. The miss itself is the same judgement on a seeded world that the live proof exercised — a promise planted by the board is broken by `evaluateEncounterSeeds` exactly as the harness-planted one was — so this row stands on the same HIT its sibling does, never on the evaluator test alone.',
    },
  },
  {
    id: 'seed-only-sequels-never-drawn',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A sequel whose opening assumes its parent — a promise made, a family met, a word broken — is marked `drawable: false` on its template, and the decision board never offers it: only its planter (a seed, an appointment\'s kept or missed branch, a trigger, a debug spawn) starts it (THR-1526). The encounter cache build skips it at all four appends (`isDrawable`), the divine-vision delivery beats refuse it (`isDeliverableBranchingEncounter`), and the deprecated array-scored path carries the same one-line gate. Seed resolution never reads the flag, so a named sequel still resolves, and the template keeps its catalog membership and its envelope because the seed query and `eligibleAt` read both. Before this contract the Full Moon Reckoning fired from the board and told mortals who had given no word that they had broken it (THR-1524\'s firing census: the Reckoning 1 and the Swindler Found 16 board firings on seed 42 over 200 ticks, their parents 0).',
    ulTerms: ['Drawable', 'Encounter Seed', 'Appointment'],
    mechanism: {
      kind: 'function',
      // `drawable` is the write-site symbol: the flag is authored on the template literal.
      symbols: ['isDrawable', 'isDeliverableBranchingEncounter', 'drawable'],
      module: 'src/engine/encounterCache.ts',
    },
    writeSites: ['src/data/encounters/vertical-slice.ts'],
    readSites: [
      'src/engine/encounterCache.ts',
      'src/engine/deliveryBeatAdapter.ts',
      'src/engine/unifiedCandidates.ts',
      'src/engine/__tests__/encounterSeedLiveness.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        'THR-1526 — `npm run census:firings` (seeds 42 and 99, medium, 200 ticks, every new unified action harvested per tick and attributed by `spawnedFromSeedId`): the four seed-only sequels show 0 board firings on both seeds; the Swindler Found fires once per seed, seeded by the Swindled Family, which itself fired 2 and 7 times after its envelope widened to rural (0 before). `appointment-generatedWorld.test.ts` proves the Reckoning still fires from the Crossroads\' missed branch on a seeded world, and the kept branch still fires the Full Moon Collection.',
    },
  },
  {
    id: 'delivery-beat-plays-its-encounter',
    producerSystem: PROGRESSION,
    consumerSystem: ENCOUNTERS,
    intent:
      'A vision you witness is a scene you see. A delivery beat ("A Vision — …") wraps a branching encounter; pressing Witness mints that encounter on The First, where The First stands, and opens it in the encounter veil — so its own aftermath runs against the mortal the scene is about (THR-1650). The Director offers only a vision that can bind The First (one is bonded, stands somewhere, and stands at the kind of place the encounter is set in); one that cannot is withheld and traced `beat.delivery_skipped`, never shown and then failed. **Retired:** `resolvePendingBeat` no longer runs a delivery template\'s fallback reactions — it used to run them against the god, writing a mortal scene\'s consequences on the wrong actor (the THR-1526 untrue-scene class).',
    ulTerms: ['Ascendant Beat', 'The First', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['prepareDeliveryEncounter', 'bindDeliverySubject'],
      module: 'src/engine/deliveryBeatAdapter.ts',
    },
    writeSites: ['src/engine/deliveryBeatAdapter.ts'],
    readSites: [
      'src/components/Game/GameView.tsx',
      'src/engine/ascendantBeat.ts',
      'src/engine/__tests__/deliveryBeatPlayback.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-27',
      evidence:
        'THR-1650 — on `?view=game&seeded&size=medium` (Playwright, 1920×1080): Kael Thornweaver moved to a spawned hamlet, `__DEBUG.fireBeat(\'beat.delivery.encounter.slice.the_table_that_holds\')`, the modal showed the encounter\'s real title and teaser, and Witness opened `EncounterVeil` (`getOpenModals()` → `[\'EncounterVeil\']`) on Kael Thornweaver with trace `beat.delivery_played … opened on ind_dev_the_first`. `deliveryBeatPlayback.test.ts` pins that no aftermath reaction runs for a delivery beat (spy on `applyEncounterAftermathReaction` never called) while a pool beat\'s still does, the four bind refusals, and that with no First the Director never draws a delivery beat.',
    },
  },
  {
    id: 'offering-take-up-unlocks-card',
    producerSystem: PROGRESSION,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'The world offers three cards each day; the card the god takes up is in its hand. `resolvePendingBeat` (offering branch) adds the chosen card to `unlockedActionIds` — the one list the drawer reads through `isActionRevealed` — and pays the price into `offeringSpentBySphere`, never the earned counter (THR-1811). A choice not offered, or no longer affordable, resolves as passed and moves nothing.',
    ulTerms: ['Ascendant Beat', 'Offering'],
    mechanism: { kind: 'function', symbols: ['unlockedActionIds'], module: 'src/engine/ascendantBeat.ts' },
    writeSites: ['src/engine/ascendantBeat.ts'],
    readSites: ['src/engine/actionUnlock.ts', 'src/engine/targetActions.ts', 'src/engine/views/godRail.ts', 'src/engine/__tests__/godProgression.test.ts'],
    verifiedLive: {
      date: '2026-10-14',
      evidence:
        'THR-1811 — `godProgression.test.ts` "taking one up unlocks it, spends from the ledger, and never touches the earned counter": the card lands in `unlockedActionIds`, `essenceEarnedBySphere` is unchanged and `offeringSpentBySphere` rises by the traced `offering.taken` price; seed 42 headless rose an offering of three cards at tick 21 that passed at the tick-36 day boundary.',
    },
  },
  {
    id: 'rung-gift-unlocks-key',
    producerSystem: PROGRESSION,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A rung opening gives its key cards one at a time. `phaseAscendantProgression` queues `rungGiftsFor(n)` when a rung opens and offers the head as a `rung_gift` beat every `RUNG_GIFT_SPACING` ticks; resolving it unlocks the card into `unlockedActionIds` (`action.unlock.granted` via `rung`). Rung 2 leads with the secondary reach signature. A held key is skipped, never offered (THR-647, THR-1811).',
    ulTerms: ['Ascendant Beat', 'Rung', 'Key card'],
    mechanism: { kind: 'function', symbols: ['unlockedActionIds'], module: 'src/engine/phaseAscendantProgression.ts' },
    writeSites: ['src/engine/phaseAscendantProgression.ts', 'src/engine/ascendantBeat.ts'],
    readSites: ['src/engine/actionUnlock.ts', 'src/engine/__tests__/godProgression.test.ts'],
    verifiedLive: {
      date: '2026-10-14',
      evidence:
        'THR-1811 — `godProgression.test.ts`: three summed marks open rung 2, the secondary signature is the first gift, the next key waits `RUNG_GIFT_SPACING`, a held key is skipped, and the resolve traces `via: rung`.',
    },
  },
  {
    id: 'rung-reads-attunement-marks',
    producerSystem: QUINTESSENCE,
    consumerSystem: PROGRESSION,
    intent:
      'The god\'s rung on the card ladder is the sum of attunement marks over the spheres it bought (`getAttunementMarksCrossed`, THR-1765), read each tick by `rungMarks`. Read only: spending on offerings writes `offeringSpentBySphere`, never `essenceEarnedBySphere`, so taking up a card never lowers the rung (THR-1811).',
    ulTerms: ['Rung', 'Attunement'],
    mechanism: { kind: 'function', symbols: ['getAttunementMarksCrossed'], module: 'src/engine/dominion.ts' },
    writeSites: ['src/engine/dominion.ts'],
    readSites: ['src/engine/godProgression.ts'],
    verifiedLive: {
      date: '2026-10-14',
      evidence:
        'THR-1811 — `godProgression.test.ts` "sums marks over the bought spheres only" (life 60 + spirit 20 → 3; unbought mind 600 → 0); seed 42 headless opened rung 1 at tick 21, the first tick after the spine ended.',
    },
  },
  {
    id: 'offering-respects-reach-gate',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: PROGRESSION,
    intent:
      'The offering never offers a card the drawer would hide. The reach gate is one predicate, `isWithinGodReaches`, called by `getTargetActionSlots` and by `offerableCards` (THR-1811). The drawer\'s sphere gate still counts without hiding, so the offering does not apply it unless `OFFERING_IN_SPHERE_ONLY` is on.',
    ulTerms: ['Reach', 'Offering'],
    mechanism: { kind: 'function', symbols: ['isWithinGodReaches'], module: 'src/engine/targetActions.ts' },
    writeSites: ['src/engine/targetActions.ts'],
    readSites: ['src/engine/godProgression.ts', 'src/engine/targetActions.ts'],
    verifiedLive: {
      date: '2026-10-14',
      evidence:
        'THR-1811 — `godProgression.test.ts` "offers only market cards at or below the open rung, not held, inside the god\'s reaches" asserts `isWithinGodReaches` on every offered card; the drawer suites (`targetActions*.test.ts`) pass unchanged on the extracted predicate.',
    },
  },
  {
    id: 'encounter-seed-resolves-by-query',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'An encounter plants its sequel by naming a family in game words — { kind: "encounter_template", tags: ["#circle_errand"] } — and the one content-query resolver finds it when the seed comes due, so a renamed template keeps its family and a newly authored one joins by carrying the tag. This replaces two rotting operands: a literal templateId, and encounterFamily, which was an id *prefix* and rotted the same way one level up. Measured before the change: of the 51 families the corpus authors, 41 matched no template at all, and seven seeds named templateIds that do not exist — so 48 kinds of promised follow-up had been withering on arrival, indistinguishable from a system that was never wired. The query travels on the seed rather than being drawn at plant time, so one site resolves and the family may have grown in the twenty ticks before the sequel is owed (THR-1488, slice 4 of THR-1481).',
    ulTerms: ['Content Query', 'Content Tag', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: [
        'seedContentQuery',
        'ENCOUNTER_FAMILY_TAGS',
        'validateEncounterSeedRefs',
        'describeContentQuery',
      ],
      module: 'src/engine/encounterSeeding.ts',
    },
    // The producing half is the resolution rule itself — the alias table and the
    // query-builder that says what a seed resolves by. The two planting sites
    // (`encounterAftermath`, `strategicActionLifecycle`) copy an authored query onto the
    // seed and name none of these symbols, so they sit on the reading side of the grep
    // even though they write the seed: what crosses this boundary is the *rule*, and one
    // module owns it.
    writeSites: [
      'src/engine/encounterSeeding.ts',
    ],
    readSites: [
      'src/engine/nudgeGrantLiveness.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/strategicActionLifecycle.ts',
      'scripts/check-encounter.ts',
      'src/engine/__tests__/encounterSeedLiveness.test.ts',
    ],
    verifiedLive: {
      date: '2026-09-12',
      evidence:
        "THR-1488 slice 4. Seventeen family tags seated and applied to 78 templates by prefix, so every aliased family names exactly the set its prefix named (asserted as a superset-both-ways guard in encounterSeedLiveness.test.ts — the tag may be wider, as #delve became when encounter.delve_into_depths joined a family its id spelling could never reach, but never narrower). ENCOUNTER_FAMILY_TAGS rewrites the prefix form for one release; a prefix with no row falls through to the pre-change scan, so the 41 dead families behave exactly as before while being counted. The gate validateEncounterSeedRefs is fatal on a dead templateId and an empty query and advisory on a dead prefix; wired into check:encounter (which sweeps encounter.* only) and into a corpus-wide vitest over all 744 templates, because every one of the seven fatal findings lived OUTSIDE the encounter. prefix and the runner alone reported the corpus clean. Both fatal arms falsified on encounter.slice.bargain_at_crossroads and each failed by name in both the runner and the vitest, then reverted. The seven dead references were repaired onto family queries in the same pass: the Court's tip to the watch, its two district inquiries, and the courtier's off-books commission can now arrive for the first time.",
    },
  },
  {
    id: 'undertaking-catalyst-resolves-by-query',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Encounters & Dilemmas',
    intent:
      'A completed undertaking seeds its catalyst follow-up by family query rather than by literal id, through the same PendingEncounterSeed path an aftermath seed takes, so the two planters cannot disagree about what a dead reference does. This activates a field that had never once fired: every id the seven packs spelled was encounter_<name> while the corpus spells encounters encounter.<name>, so all 33 references resolved to nothing and every catalyst seed planted since the feature shipped withered on arrival — recorded as DORMANT in THR-1481\'s substrate inventory for exactly that reason. check:undertaking is now fatal on both operands, which is what keeps the field from going dormant a second time (THR-1488, slice 4 of THR-1481).',
    ulTerms: ['Content Query', 'Undertaking', 'Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['catalystQuery', 'maybeSeedCatalyst', 'undertakingWriteSet'],
      module: 'src/engine/strategicActionLifecycle.ts',
    },
    writeSites: [
      'src/types/strategicAction.ts',
      // THR-1497: the cell arm — the one the live board walks.
      'src/data/undertaking-cells.ts',
      'src/data/strategic-packs/builderStrategicPack.ts',
      'src/data/strategic-packs/courtStrategicPack.ts',
      'src/data/strategic-packs/merchantStrategicPack.ts',
      'src/data/strategic-packs/scholarStrategicPack.ts',
      'src/data/strategic-packs/wandererStrategicPack.ts',
      'src/data/strategic-packs/warlordStrategicPack.ts',
      'src/data/strategic-packs/zealotStrategicPack.ts',
    ],
    readSites: [
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/encounterSeeding.ts',
      'src/data/content-eval/undertakingContract.ts',
      'scripts/check-undertaking.ts',
    ],
    verifiedLive: {
      date: '2026-09-16',
      evidence:
        "THR-1488 slice 4. All 35 catalyst sites across the seven packs migrated from literal lists to catalystQuery, each pack taking the family whose errands the work disturbs (builder → #fellowship_errand, court → #court_errand, merchant → #consortium_errand, scholar → #covenant_errand, wanderer → #delve, warlord → #company_errand, zealot → #temple_errand); zero catalystEncounterIds literals remain in the packs. undertakingWriteSet records the query as a catalyst entry, which was load-bearing rather than cosmetic: for several pack templates the catalyst list is the only write they declare, so migrating without recording would have flipped them to 'a work whose only product is prose' and reported a regression the migration did not cause. The new catalysts block is fatal on both operands. Falsified twice: restoring encounter_ruin_trap on strategic_chart_the_wilds produces the violation but the template is ratcheted, so the exit code stays 0 — which is the ratchet working and only half a proof; breaking the query on strategic_mount_expedition, which passes, turns check:undertaking -- --all from exit 0 to exit 1 with `catalysts: catalystQuery matches no content`. Both reverted; --all is green at 116 checked, 0 unlisted failures. RE-VERIFIED 2026-09-13 (THR-1489 slice 5): the contract stays LIVE — the path is wired and the gate is fatal on both operands — but the census measures the site UNREACHED on the live board. check:content-model-census at seed 42 / 200 ticks / medium reports undertaking_catalyst with 0 resolved and 0 empty, because UNDERTAKING_MODEL is 'cells' and a profile's templateIds are not walked under it: all 35 catalystQuery carriers are legacy-arm pack templates and zero of the 60 cell templates carry the field (THR-1497). So LIVE here means the wiring arrives, not that a player ever meets it. The catalyst_seeded live-proof claim is deliberately gated on the write set rather than asserted against a pack reached by a review lever, which would be a green check on an uncovered condition. RE-VERIFIED 2026-09-16 (THR-1497): the player meets it now. The catalyst sits on the cell — UNDERTAKING_CELL_CATALYSTS in undertaking-cells.ts, eleven cells the live board walks, each family chosen for what the work disturbs — and two defects in this contract's consumer were fixed with it: resolveSeedByQuery traced every seed at encounter_seed (undertaking_catalyst was in CONTENT_QUERY_SITES and emitted by nothing; now derived from the seed's sourceReactionId), and it read a Place's absent subtype instead of its Location's (now seedTargetSubtype). Measured on seed 42 / medium / 200 ticks with a durable per-tick probe: 14 catalyst seeds planted, 6 spawned an errand (tg.quest.pocket_run ×2, tg.quest.warehouse_raid, bf.quest.lay_foundation, bf.quest.repair_wall, mc.quest.siege_work); check:undertaking-live cell.create.network --seed 3 passes catalyst_seeded (tg.quest.fence_goods). The census row can still read 0/0 at 200 ticks because the 2000-entry ring evicts mid-run firings — the spawned action's spawnedFromSeedId, now stamped on every seed spawn, is the record that survives.",
    },
  },
  {
    id: 'undertaking-object-types',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'An undertaking is a verb — create · change (raise | lower) · use · control (claim | seize) · destroy · observe — acted on a kind of thing the world-object catalogue names (Area, Location, Place, Route, Mortal, Faction, Company, Army, Network, Companion, Item, Power, Condition, Agreement, Standing). Each kind registers once — its graph shape, the edges that say who holds one, its tier source, its harm class, and what each verb does to it, which is the graph op its owning system already had — and the one resolver dispatches every cell completion through that registry, naming the object on the world-change trace. A verb a kind does not declare is refused and traced unreachable, never faked; the generated grid (every kind × every verb) names each undeclared cell as an open decision or not an object, and fails the build when a cell has no place on it (THR-1392).',
    // Keyed on the registry and the resolver together: the registry is what crosses
    // the boundary (an object system declares its verbs there), the resolver is the
    // one reader that turns a declaration into a world change.
    mechanism: {
      kind: 'function',
      symbols: ['UNDERTAKING_OBJECT_TYPES', 'resolveUndertakingCompletion', 'resolveObjectOwners', 'undertaking_cell_unreachable', 'ownershipOverride', 'eligibilityRefusal'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: [
      'src/data/undertaking-objects.ts',
      'src/data/undertaking-cells.ts',
    ],
    readSites: [
      'src/engine/undertakingResolver.ts',
      'src/engine/undertakingMotive.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/divisionRule.ts',
    ],
    verifiedLive: {
      date: '2026-09-08',
      evidence:
        'THR-1403 flipped `UNDERTAKING_MODEL` to `cells`: the board walks each mortal’s division-rule spread (`deriveDivisionCells`, category × leading Reaches) with the profile’s hand-listed cells on top, rotated by tick and actor, the per-ambition cap not binding a cell; the authored templates are absorbed (a profile’s `templateIds` are not walked) and stay as the legacy arm the review levers start by name. Falsified in `divisionRule.test.ts` (derived cells the hand list never named are walked; none under `templates`; six cell candidates from one ambition where the cap allows five; mentorship rides beside the spread for its categories) and on two 150-tick seeds by `npm run census:cells`: 163 · 74 starts, 136 · 49 completions, 14 · 23 distinct cells, multi-tick finish rate 29.6% · 53.7% (19.0% · 24.4% under the old durations). `census:undertakings` fails its variety floor (14 · 23 distinct against 25) on object supply — no routes, companies, networks, agreements or quarrels at seeding — which is THR-1437’s Done-when.',
    },
  },
  {
    id: 'mortal-dies-through-one-funnel',
    producerSystem: 'Agent Lifecycle',
    consumerSystem: 'Ambitions & Undertakings',
    intent:
      'Every mortal leaves the world through one function, so every death owes the same guards and every reader sees the same shape. `markMortalDead` carries, in order: the `death_prevented` ward (THR-1241 — the ward wins and the caller resolves as *survived*, never as an error), the Aspect echo (THR-479 — an Aspect of the god is never unmade), and then the write in the caller\'s `mode`. `retain` leaves the node carrying `deceased`, `deceasedTick`, `deathCause` and `slainBy` so the chronicle can still name the dead and the grievance lane can still avenge them; `remove` sweeps the edges and deletes, which is what the lifecycle\'s own low-reputation death has always done. Callers today: the lifecycle (`remove`), band opposition, the plot, and the god\'s commissioned killing (`retain`), and all four ask the ward. THR-1534 closed the two that did not: band opposition\'s `applyCasualty` now builds the override context, and `GraphOpContext.overrideCtx` carries it to `mark_mortal_dead` from every builder that holds `GameState`. Behaviour is preserved for every death that existed before the extraction; whether *every* death should retain is deliberately left open, because it would change every node-absence reader at once. The Physical Conflict fight framework (THR-1258) is the next caller — it calls this, it does not extract its own (THR-1430).',
    // Keyed on `deceased` rather than on the function: what crosses this boundary is
    // the *property the funnel writes*, and no consumer calls `markMortalDead` — they
    // all read the mark it leaves. Declaring the writer's own name here reported the
    // consumers as starving, which is the map working.
    mechanism: {
      kind: 'property',
      symbols: ['deceased', 'markMortalDead'],
      module: 'src/engine/agentLifecycle.ts',
    },
    writeSites: [
      'src/engine/agentLifecycle.ts',
      'src/engine/groups/bandOpposition.ts',
      'src/engine/graphOpExecutor.ts',
      'src/data/undertaking-objects.ts',
      // THR-1566: a commander killed in a battle's aftermath (`cause: 'battle'`, retained).
      'src/engine/battleAftermath.ts',
    ],
    // THR-1545 (monsters M2, "death funnel → cast binding"): the encounter cast reads
    // the mark too — no actor spec binds a deceased node — and so does the lair-monster
    // draw gate, through `isAgentGone`.
    readSites: [
      'src/engine/groups/groupQueries.ts',
      'src/engine/factionNetwork.ts',
      'src/engine/agentDetail.ts',
      'src/engine/encounterSupportBundle.ts',
      'src/engine/monsters/liveMonster.ts',
    ],
  },
  {
    id: 'ring-is-a-group-that-stays',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Companies & Group Travel',
    intent:
      'A network is a group node that the group phase sees but never moves. `found_ring` mints it through the one group mint (`createGroup`, stamped `groupKind: \'network\'`), so it is a company\'s sibling rather than a new shape, and every membership query already reads it. The phase enumerates `GROUP_PHASE_KINDS` (companies and networks) for upkeep, cohesion and dissolution and gates only the movement sub-step on `GROUP_KINDS_THAT_TRAVEL` — the two lists are separate because each half alone is a defect: widening the enumeration without gating movement makes rings travel, and gating movement without widening the enumeration leaves them invisible to upkeep and dissolution. `getAllGroups` still defaults to companies alone, so its ~40 existing callers are unchanged. A ring has no position of its own; its reach is measured from every living member (`RING_REACH_HEXES`), which is what lets it act somewhere its leader has never been (THR-1430).',
    mechanism: {
      kind: 'function',
      symbols: ['foundRing', 'ringMemberInReachOf', 'GROUP_PHASE_KINDS', 'GROUP_KINDS_THAT_TRAVEL'],
      module: 'src/engine/strategicGraphOps.ts',
    },
    writeSites: [
      'src/engine/strategicGraphOps.ts',
      'src/engine/groups/groupFormation.ts',
    ],
    readSites: [
      'src/engine/groups/phaseGroups.ts',
      'src/engine/groups/groupQueries.ts',
      'src/engine/agentDetail.ts',
    ],
  },
  {
    id: 'mortal-learns-a-spell',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Attachments, Items & Possessions',
    intent:
      'A mortal who studies a working comes to hold it, and the systems that ask "what can this person do?" get their answer from the graph rather than from the study. `create × Power` (`learn_spell`) is the first writer of `knows_spell`, and the Power kind now has a node shape: one shared `spell`-subcategory trait definition per template, minted at seeding, with per-bearer state on the edge (THR-1395). The two edges mean different things and both cross this boundary — `knows_spell` is the biography and is unlimited, `has_trait` is what the mortal carries now and is held to `SLOT_CAPS.spell` by the attachment system\'s own slot pass. Learning past the cap writes the knowledge and not the carry, which is a state the sheet reports rather than a refusal (THR-1429).',
    ulTerms: ['Spell', 'Power', 'Bestowal'],
    mechanism: {
      kind: 'edge',
      symbols: ['knows_spell', 'has_trait', 'spellDefinitionNode', 'SLOT_CAPS'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: [
      'src/data/undertaking-objects.ts',
      'src/engine/seedAttachments.ts',
    ],
    readSites: [
      'src/engine/agentAttachments.ts',
      'src/engine/spellActivation.ts',
      'src/debug-bridge.ts',
      'scripts/cli.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        'THR-1429. Seeded worlds carry exactly SPELL_TEMPLATES.length definition nodes and none per bearer (seed 42 small, tick 2: 5 nodes, ids power.spell.*). `spawn undertaking npc_11 cell.create.power --band success` on seed 42 small leaves both a knows_spell edge and a wielded has_trait edge pointing at the SAME node (power.spell.spell_crystal_gate). The cap, the non-caster refusal, the already-known refusal and the no-definition fail-soft are each falsified in src/data/__tests__/dormantKindsPowersConditions.test.ts, as is the rule that the op reports the EDGE it created rather than the shared node — reporting the node handed christenCompletedWork a world-shared node to rename, observed renaming Crystal Gate for every mortal alive before the fix.',
    },
  },
  {
    id: 'a-mortal-is-taught-a-spell-by-a-god-or-a-book',
    producerSystem: 'Ascendant Beats & Progression',
    consumerSystem: 'Attachments, Items & Possessions',
    intent:
      'A god can teach a mortal a spell, and some books teach whoever comes to hold them (THR-1231 acquisition channels 1 and 4). Every channel writes through one seam, grantSpell, which records where the spell came from on the knows_spell edge (source divine + grantedBy, or tome + viaItemId); the sheet reads that edge to say who or what taught it, and the cast resolver reads it to make a god-taught transgression echo back to the god.',
    ulTerms: ['Spell', 'Bestowal'],
    mechanism: {
      kind: 'edge',
      symbols: ['knows_spell', 'grantSpell', 'applyTeachSpell', 'onItemAcquired', 'spell_grant'],
      module: 'src/engine/spellGrant.ts',
    },
    writeSites: [
      'src/engine/spellGrant.ts',
      'src/engine/ascendantExpression.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/rewardPool.ts',
      'src/engine/itemGenerator/mintGeneratedItem.ts',
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/agentAttachments.ts',
      'src/engine/spellCasting.ts',
      'src/engine/targetActions.ts',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-10-04',
      evidence:
        'THR-1672. spellGrant.test.ts: Teach a Spell on a threaded priest writes knows_spell { source: divine, grantedBy }; with no thread it no-ops (no_thread). Teaching a library transgression raises the doom clock tickModifier by DIVINE_TEACH_DARK_DOOM and the mortal’s region pressure by DIVINE_TEACH_DARK_DETECTION; teaching an authored spell moves neither. A cast of the god-taught transgression adds DIVINE_TAUGHT_CAST_DETECTION and its forbidden_contact mark reads "… was cast — <god>’s teaching". instantiateReward of reward_tomes_scrolls_veilscript_fragment teaches a farmer (source tome, viaItemId = the clone), once; the sheet entry carries learnedFrom "Veilscript Fragment"; a seized book teaches its new holder. A spell_grant nudge reaction teaches the scene actor from the god. The three pre-existing writers (seedSpellKnowing, create × Power, applySpellStamp) write byte-identical edges through grantSpell (spellGrant.pin.test.ts snapshots, written before the repoint).',
    },
  },
  {
    id: 'mortal-inflicts-a-condition',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Effects & Conditions',
    intent:
      'A mortal can now put something on another mortal, and every system that already read conditions reads these unchanged. `create × Condition` (`inflict_condition`) and `destroy × Power` (`seal_power`) mint through the catalog\'s own `instantiateReward`, so an inflicted blessing or curse is the same shape an encounter reward has always produced — with two additions on the bearer\'s edge that make it legible as somebody\'s doing: `sign` (blessing | curse | seal) and `inflictedBy`. The **sign is the gate**: self or an ally is a blessing, un-gated; a mortal the actor holds a motive against is a curse; a stranger is refused, and there is no neutral third outcome. A curse or a seal registers the `afflicted` harm class, which crosses into the grievance funnel; a blessing registers none, and that asymmetry is decided per completion rather than per template, so the op carries the harm class the completion site reads (THR-1429).',
    ulTerms: ['Condition', 'Curse', 'Blessing'],
    mechanism: {
      kind: 'function',
      symbols: ['inflictCondition', 'resolveConditionSign', 'instantiateReward', 'isSpellSuppressedFor', 'afflicted'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: [
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/conditionDecay.ts',
      'src/engine/effects/effectSuppression.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/agentAttachments.ts',
      'src/engine/strategicActionLifecycle.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        'THR-1429. On seed 42 small a motive-gated `cell.create.condition` left reward_condition_nightmares on npc_10 with sign=curse, inflictedBy=npc_11 and ticksRemaining=19 (24 from CURSE_DURATION_TICKS_BY_BAND.success, decayed 5 by conditionDecay — the live reader), plus an undertaking_outcome event carrying harmClass=afflicted, victim npc_10, culprit npc_11. `cell.destroy.power` left reward_condition_null_touched with sign=seal and the bearer reading sealed through the effect walker. The blessing arm registers no harm, and the stranger arm refuses no_sign — both falsified in src/data/__tests__/dormantKindsPowersConditions.test.ts, along with the cross-bearer guard: a second wielder of the same shared spell node is NOT sealed when the first is cursed.',
    },
  },
  {
    id: 'factory-pack-registry',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Strategic Projects & Control',
    intent:
      'A template the undertaking factory compiles reaches the one decision board the same way a hand-written one does — through the template registry — without an author ever editing a pack array. The compiler writes `strategic-packs/factory/<slug>.ts` and registers the export in the factory aggregate, the id in its kind row and in each ambition profile it names; the registry joins the aggregate last so factory output can never shadow an authored id. A template registered in two of the three places is unreachable by luck, which is the defect the compiler exists to make impossible.',
    // Keyed on the aggregate, not on the compiler: the durable thing crossing the
    // boundary is the array the registry joins. How a file gets into it is the
    // compiler's business.
    mechanism: {
      kind: 'function',
      symbols: ['FACTORY_STRATEGIC_TEMPLATES', 'ALL_PACKS', 'registerInFactoryIndex'],
      module: 'src/data/strategic-packs/factory/index.ts',
    },
    writeSites: [
      'src/data/content-eval/undertakingPackage.ts',
    ],
    readSites: [
      'src/engine/strategicActionCandidates.ts',
    ],
    // UNVERIFIED-OK rather than LIVE: the join is real and the compiler round-trip
    // is proven on a fixture (registered ×3, re-run identical, emitted test green,
    // live proof of the compiled copy proved on seed 42 — then reverted), but the
    // aggregate ships empty until the pilot batch (slice 5) compiles the first
    // template a live game can start. A green badge has to mean traffic.
    deferralTicket: 'THR-1300',
  },
  {
    id: 'binder-decision-traced',
    producerSystem: 'Ambitions & Undertakings',
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'Every casting decision an undertaking makes reaches the narrative surface: the trace answers "why is this moment generic?" after the fact (it fires on a slot that bound nobody as loudly as on one that bound somebody), and a lost must-persist cast member is carried into the checkpoint moment by name — "loses Old Maerin" rather than the anonymous "hits serious trouble" the complication class produced before.',
    mechanism: {
      kind: 'trace',
      symbols: ['binding_decision', 'resolveBinding', 'runBindPass'],
      module: 'src/engine/binding/binder.ts',
    },
    writeSites: [
      'src/engine/binding/binder.ts',
      'src/engine/binding/undertakingBindPass.ts',
    ],
    readSites: [
      'src/types/trace.ts',
      'src/engine/undertakingCheckpoints.ts',
    ],
    // The bind pass (slice 4) is the first caller, so the category is emitted from a
    // path the simulation actually travels. It stays UNVERIFIED-OK rather than LIVE
    // until a template declares cast: the pass early-returns on an empty bundle, and
    // no shipped template carries one — doc 2 (THR-1297) authors the first.
    deferralTicket: 'THR-1297',
  },
  {
    id: 'binding-registry-reaper-hook',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: 'Ambitions & Undertakings',
    intent:
      'A siege that razes an undertaking’s bound stage, or a battle that kills its bound commander, breaks the binding loudly instead of silently — the recon (THR-1289) measured battle destruction as the one confirmed live must-persist violation, since the destruction pool never reads persistence in either flavour and the commander kill bypasses the lifecycle and emits nothing at all. Detection sits on the sole node-removal funnel all ~25 deleting call sites pass through, so the same seam covers every other reaper and any reaper not yet written; housekeeping (sublocation dissolution) instead defers on a bound stage, because a chore waits and a story does not.',
    mechanism: {
      kind: 'function',
      symbols: [
        'onNodeRemoved',
        'installBindingRemovalHook',
        'makeDissolutionHold',
        'binding_severed',
      ],
      module: 'src/engine/binding/bindingRegistry.ts',
    },
    writeSites: [
      'src/engine/graph.ts',
      'src/engine/orchestrator.ts',
      'src/engine/phaseSublocations.ts',
    ],
    readSites: [
      'src/engine/binding/bindingRegistry.ts',
      'src/engine/binding/undertakingBindPass.ts',
    ],
    // Registered per tick by the orchestrator (slice 4) and consulted by both
    // dissolution call sites. Same reason as the row above for not badging LIVE:
    // the ledger is empty until a template declares cast.
    deferralTicket: 'THR-1297',
  },
  {
    id: 'encounter-scored-binder-optin',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Ambitions & Undertakings',
    intent:
      'An encounter template can opt its cast onto the same scored board undertakings use, one template at a time. Two things follow for a migrated template: casting stops being "the first body at this place whose job title matches" and starts weighing story ties, identity fit, distance and role scarcity; and its authored `must-persist` declarations finally reach the binding ledger, so housekeeping defers on that person and a reaper’s kill is traced as a severance instead of vanishing. The recon (THR-1289) measured `persistence` as written 60+ times across the corpus and read by zero consumers — this is the seam that starts retiring that, without a big-bang migration the un-migrated corpus would have to survive.',
    mechanism: {
      kind: 'function',
      symbols: [
        'useScoredBinder',
        'EncounterBinderContext',
        'prepareEncounterSupportBundle',
        'resolveBinding',
      ],
      module: 'src/engine/encounterSupportBundle.ts',
    },
    writeSites: [
      'src/engine/encounterSupportBundle.ts',
      'src/engine/phaseAgentDecision.ts',
      'src/engine/binding/encounterBinderContext.ts',
      'src/engine/debugEncounterTools.ts',
      'src/components/Game/GameView.tsx',
      'scripts/cli.ts',
      'src/data/encounters/one-body-short.ts',
    ],
    readSites: [
      'src/engine/binding/binder.ts',
      'src/engine/binding/bindingRegistry.ts',
      'src/engine/binding/applyBinding.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        "THR-1305. Slice 6 left this row UNVERIFIED-OK on measurement rather than caution — 120 ticks at seed 42/medium produced 91 encounter actions across 52 templates and zero firings of the exemplar, so no live run had travelled the route. It is now travelled, and the thing that made the proof cheap is the fix itself: the review levers were wired to the same board. `?spawn=`, `?forceencounters` and the CLI `spawn encounter` supplied no `EncounterBinderContext`, so a migrated template was cast by the legacy first-role-match resolver and wrote no ledger row — content review of a migrated encounter reviewed a different casting than players get. Live proof, CLI seed 42/medium: `tick 30` then `spawn encounter @hero encounter.border.one_body_short` leaves `state.strategicState.bindings` holding `{projectId:'enc_encounter.border.one_body_short_asc.archetype.chaos_0', castKey:'survivor', persistence:'must-persist', boundRole:'mercenary', boundAtTick:30, status:'live'}`. Control arm in the same harness: the un-migrated `cg.quest.gate_duty` writes zero `enc_*` rows, so the opt-in gate still holds live and the row is not evidence that every template now ledgers. The assembly rule (a context is built only when BOTH a runtime and `strategicState` exist, else the legacy path) moved into `binding/encounterBinderContext.ts` so the four call sites share one copy; `getBindings` tolerates an absent strategic state by returning `[]`, so an assembler skipping that check would write rows to an unowned array and report a successful bind. Non-vacuous by `src/engine/binding/__tests__/debugToolsBinderWiring.test.ts` (7 tests, both entry points, both fallback arms) — falsified in two controlled arms: with the binder not threaded, 2-of-7 red; with the caller's agent *query* stamped as `actorId` instead of the resolved node id, 1-of-7 red because `binder.ts`'s self-exclusion (`node.id === request.actorId`) stops matching and the agent is cast as their own fellow survivor. The 8 golden opt-in tests are unchanged and green, so the un-migrated corpus is untouched.",
    },
  },
  {
    id: 'destroy-candidates-gated-on-motive',
    producerSystem: FACTIONS,
    consumerSystem: AMBITIONS,
    intent:
      'A mortal may only destroy what they have a reason to destroy — candidate generation reads the world\'s standing quarrels before offering a destroy verb.',
    ulTerms: ['Undertaking', 'Faction'],
    // The carrier is `motiveGate` on the template plus `evaluateMotiveGate`, which is
    // the single reader. `resolveTargetOwners` is named deliberately: it is the seam
    // THR-1297 slice 3's `owns` edge extends, and a caller that walks ownership edges
    // itself instead of asking through here is exactly the drift this row exists to
    // catch — two answers to "who holds this" is how the `controls` inventory got the
    // way it is.
    mechanism: {
      kind: 'function',
      symbols: ['motiveGate', 'evaluateMotiveGate', 'resolveTargetOwners', 'MOTIVE_GATE_KINDS', 'GRUDGE_PROVENANCE'],
      module: 'src/engine/undertakingMotive.ts',
    },
    writeSites: [
      'src/data/strategic-packs/warlordStrategicPack.ts',
    ],
    readSites: [
      'src/engine/undertakingMotive.ts',
      'src/engine/strategicActionCandidates.ts',
      'src/data/undertaking-kinds.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        'THR-1297 slice 2. The corpus held exactly one `verb: \'destroy\'` template in 43 — `strategic_raid_supply_lines` — and it was offerable against any town/city/camp/fort in range with no quarrel behind it, while its own completion prose said "the enemy will feel the lack" about people who were not the actor\'s enemy. It now declares `motiveGate: [\'rivalry\',\'grudge\',\'faction_war\']` and generation refuses it unless the actor holds one of those toward a holder of the target. Every motive reads a relation the world already wrote, so nothing new is recorded: `hostile_to` (bare ⇒ rivalry, injury-stamped ⇒ grudge, read across all three provenance keys the three writers each chose independently — `cause`/`reason`/`basis`), a shared `active` `pursues` ambition node, and `relates_to.isRival` via the existing `areFactionsHostile`. Two refusal reasons kept distinct because they want different fixes: `no_motive` (held, no quarrel) and `no_motive_unowned` (nobody holds it). Both reach a trace through the candidate-board trace\'s new capped `refusals` field — before this the board reported a bare rejection *count*, so every generation gate including `no_eligible_apprentice` was invisible from a run dump. Non-vacuous by `src/engine/__tests__/undertakingMotiveGate.test.ts` (21 tests): each refusal is paired with the same fixture offering the same candidate once the motive exists, so a gate that simply always refused would fail; falsified 8-of-21 red with `evaluateMotiveGate` stubbed to allow. Live measurement, seed 42/medium at tick 60: all 21 raidable settlements carry a controlling faction (so the `unowned` arm is not the common case), against 30 `hostile_to` edges and 12 declared faction rivalries across 49 factions — the verb stays reachable and grows more so as grudges accumulate. Full suite 18569 green; 30-tick seed-42 smoke reached tick 30, 377 agents, 49 events.',
    },
  },
  {
    id: 'holdings-single-writer-owns-edge',
    producerSystem: AMBITIONS,
    consumerSystem: ATTACHMENTS,
    intent:
      'What a mortal owns is written in exactly one place. The `owns` edge is the authority; the bearer-side attachment is its face, and both are minted, moved and retired by `holdings.ts` alone.',
    ulTerms: ['Attachment', 'Undertaking'],
    // The contract this row guards is a NEGATIVE as much as a positive: no module
    // other than holdings.ts may write an `owns` edge or a `holding`-category
    // attachment node. A second writer is how `controls` reached 132 occurrences
    // across 72 files in five property shapes with exactly one site able to tell
    // them apart — the inventory that made this edge necessary.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['owns'],
      module: 'src/engine/holdings.ts',
    },
    writeSites: [
      'src/engine/holdings.ts',
      'src/engine/graphOpExecutor.ts',
      'src/engine/encounterAftermath.ts',
    ],
    readSites: [
      'src/engine/graphQueries.ts',
      'src/engine/graphConditions.ts',
      'src/engine/resolutionModifiers.ts',
      'src/engine/effects/effectPredicates.ts',
      'src/engine/strategicGraphOps.ts',
      'src/engine/notableAgendas.ts',
      'src/engine/orchestrator.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        'THR-1297 slice 3. `owns` ships as a NEW edge beside `controls` rather than a reuse, on the inventory\'s measured ground: exactly one of ~30 production `controls` read sites discriminates by any property (`releaseControl`\'s `controlType === \'strategic\'` filter), `influence` is write-only, and reuse would have broken seven faction-territory consumers outright plus five `[0]?.source` sites that would have become nondeterministic (NFP #3) — including `battleAftermath`\'s power vacuum, which would have deleted an agent\'s holdings on a razing. Both un-flagged agent writers migrated: `encounterAftermath`\'s `spawn_unique_location` (`via: \'creation\'`) and the two authored `add_edge` templates `action.iron.conquer` / `action.shadow.establish-network`, the latter routed through `grantHolding` from inside `executeAddEdge` so content-authored ownership obeys the single writer too — a raw `addEdge` there would have produced an `owns` edge violating its own `requiredProperties` and carrying no bearer-side face at all. Seize is one atomic call built on a new `WorldGraph.retargetEdgeSource`, because `updateEdge` rewrites the edge record without touching the `outgoing`/`incoming` adjacency maps and would have silently orphaned the edge (~30 existing `updateEdge` callers all pass `properties` only, so nothing depended on that). Non-vacuous by `src/engine/__tests__/holdings.test.ts` (18 tests) and `holdingsIntegration.test.ts` (9): the atomicity test wraps every graph mutator and asserts the place is never ownerless and never faceless at ANY observed instant, not just at the endpoints — falsified 2-of-18 red by replacing the atomic body with a release-then-grant, which is exactly the implementation the plan\'s kill criterion forbids and which the first draft of this module actually had. Home-ground scoring on your own holding ships as the handoff specified (Christian\'s veto invited, not exercised), paired with its negative: a non-owner in the same place gets no bonus, and an owner\'s title now overrides a hostile faction verdict on the same hex — the gap where an owner read as an enemy on their own land. Full suite 18601 green; 30-tick seed-42 smoke reached tick 30.',
    },
  },
  {
    id: 'encounter-outcome-holds-a-place',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      'A scene whose prose promises a holding keeps the promise. The `hold_place` outcome effect leaves the actor holding one Place of a type at the scene\'s settlement or wild place — the forge they built, the claim they staked — through the two existing writers: `createSublocation` raises the Place when none stands, `grantHolding` writes the `owns` edge and its face. One per site: an unheld one is taken up and made permanent (so a conditional mine never dissolves under its holder), one held by someone else raises nothing and pays the actor for the work. A scene never takes a holding away. The freehold then pays through holding income and reads on the sheet, the notable line and home-ground scoring like any other (THR-2048).',
    ulTerms: ['Place'],
    mechanism: {
      kind: 'function',
      symbols: ['hold_place', 'createSublocation', 'grantHolding'],
      module: 'src/engine/encounterAftermath.ts',
    },
    writeSites: [
      'src/engine/encounterAftermath.ts',
      'src/data/encounter-content.ts',
    ],
    readSites: [
      'src/engine/holdingIncome.ts',
      'src/engine/agentDetail.ts',
      'src/engine/settlementNotable.ts',
      'src/engine/resolutionModifiers.ts',
      'src/engine/sublocation.ts',
    ],
  },
  {
    id: 'encounter-outcome-guild-holds-a-building',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'The fellowship a scene names is a real faction. The `guild_hold_place` outcome effect (on *The Lease Sealed*) leaves the town\'s own guild — `pickTownGuild`: the first of `MILL_FELLOWSHIP_AFFINITIES` with a purse faction present, then most members standing there, then id; never a realm — holding the town building through a faction → Place `controls` edge (`role: \'guild_holding\'`). It is the first encounter writer of a faction→Place `controls`. One per town: an unheld one is taken up, one held by another faction stays theirs, no guild present or no free slot writes nothing. The holding reads on the guild\'s page (Connections), in its purse (held-building dues) and in its war-aim defence list; a non-realm `controls` never moves a border (THR-2077).',
    ulTerms: ['Faction', 'Place'],
    mechanism: {
      kind: 'function',
      symbols: ['guild_hold_place', 'pickTownGuild', 'heldBuildingDuesOf'],
      module: 'src/engine/encounterAftermath.ts',
    },
    writeSites: [
      'src/engine/encounterAftermath.ts',
      'src/data/encounters/mill-lease-sequels.ts',
    ],
    readSites: [
      'src/engine/factionPurse/income.ts',
      'src/engine/factionNetwork.ts',
      'src/engine/warAims/defence.ts',
      'src/engine/realmProjection.ts',
    ],
  },
  {
    id: 'encounter-outcome-raises-settlement-building',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      'A scene can raise one of a town\'s buildings — the third raiser beside the settlement economy and undertakings. When `guild_hold_place` finds no building of its kind standing and the town has a free slot (`readBuildings` < `buildingSlotsOf`), it calls `raiseBuilding` and stamps the Place with `markMortalBuilding`, so it reads as adopted and stays a Place if the town later loses it. The settlement economy then counts it like any building: its food effect, its upkeep and its slot (THR-2077).',
    ulTerms: ['Place', 'Prosperity'],
    mechanism: {
      kind: 'function',
      symbols: ['raiseBuilding', 'markMortalBuilding', 'readBuildings'],
      module: 'src/engine/settlementEconomy/building.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts'],
    readSites: [
      'src/engine/settlementEconomy/building.ts',
      'src/engine/phases/settlementEconomy.ts',
    ],
  },
  {
    id: 'one-namer-shared-primitives',
    producerSystem: AMBITIONS,
    consumerSystem: NARRATIVE,
    intent:
      'There is one rule for how an id becomes a seed and one rule for English possessives. `naming/workNames.ts` owns both; every other namer imports them rather than minting its own.',
    ulTerms: ['Undertaking'],
    // The contract is a NEGATIVE first: no module may define a second `hashSeed`,
    // `pick` or `possessive`. The positive half — that a completed undertaking is
    // christened through `generateWorkName` and that the name then outlives its
    // owner — is what the shared primitives exist to serve.
    mechanism: {
      kind: 'module-export',
      symbols: ['possessive', 'hashSeed', 'pickFrom', 'generateWorkName'],
      module: 'src/engine/naming/workNames.ts',
    },
    writeSites: [
      'src/engine/naming/workNames.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/binding/creationEffects.ts',
      'src/engine/holdings.ts',
    ],
    readSites: [
      'src/engine/groups/groupNames.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/binding/creationEffects.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        'THR-1297 slice 4. `groupNames.ts` becomes the first caller: its local `hashSeed` / `pick` / `possessive` are deleted and imported from the shared module. The group *grammar* is deliberately NOT folded in — folding companies onto the work patterns would have re-rolled every company name in every existing world, a player-facing rename with no ticket behind it, so this row guards shared primitives and two grammars rather than one namer with two callers. Pinned by `groups/__tests__/groupNameStability.test.ts`, a DIFFERENTIAL against a byte-copy of origin/main\'s implementation (a captured-literal golden would agree with itself the moment anyone regenerated it) across 17 contexts chosen to hit every pattern fork; falsified twice — stubbing `possessive` to always add `\'s` went 2-of-20 red, and offsetting `pickFrom` by one went 12-of-20 red. The possessive rule reaches the strategic packs for the first time: `renderNameTemplate` matches `{actor}\'s` as a unit so all seven shipped possessive templates render "Silas\' Workshop" instead of "Silas\'s Workshop", and the two legacy hand-rolled name strings in `executeInstantMutation` now share it (falsified 9-of-22 red by restoring raw substitution). Christening is live: 93 firings in a 150-tick seed-42 run, producing "The Deepset Granary of Thornhaven", "Miriel\'s Surveyed Research Circle", "Elior\'s Auspice Shrine". Two defects the live run caught and unit tests could not: a concatenating `{root}{noun}` pattern produced "The StandingHouse" (removed; a legibility guard over a 200-name sample now falsifies at 55 offenders), and christening initially replaced a specific noun with a generic family one ("Rill\'s Research Circle at Ardenmor Keep" became "The Ardenmor Keep House") because `createSublocation` stamps `sublocationTypeId`, not `locationSubtype`. Names outlive owners: `transferHolding` never renames, `razeHolding` retires the name into the site\'s `nameEchoes`, and `refreshHoldingFaceNames` closes the stale-face gap slice 3\'s checkpoint predicted. The christened name rides the existing completion trace rather than an emission of its own — a separate trace measurably evicted `decision_board_comparison` entries from the per-tick ring buffer and reddened `decisionBoardLiveness`\'s frozen-desire pin on a diff that authored no `motivations`. Full suite 18683 green ×2; ratchet 2973 unchanged; 30-tick seed-42 smoke reached tick 30, 377 agents.',
    },
  },
  {
    id: 'generated-item-honest-vocabulary',
    producerSystem: AMBITIONS,
    consumerSystem: ATTACHMENTS,
    intent:
      'An item the world makes promises only what the engine does. Every effect a generated item carries is a shape with a live production reader (`item-honest-vocabulary.ts`), and `mintGeneratedItem` is only ever handed an item the validator passed.',
    ulTerms: ['Rarity Band', 'Artifact Trait'],
    // Producer: the validator + the vocabulary it reads. Read site: the minter (it is
    // handed only validated items, via `generateValidItem`) and the gate test's engine
    // read-back, which mints each item into a test world and calls the named reader.
    mechanism: {
      kind: 'module-export',
      symbols: ['validateGeneratedItem', 'conditionsBlockedBy'],
      module: 'src/engine/itemGenerator/validateGeneratedItem.ts',
    },
    writeSites: [
      'src/engine/itemGenerator/validateGeneratedItem.ts',
      'src/data/item-honest-vocabulary.ts',
    ],
    readSites: [
      'src/engine/itemGenerator/mintGeneratedItem.ts',
      'src/engine/strategicGraphOps.ts',
      'src/engine/itemGenerator/readBack.ts',
      // THR-1626: the reward draw's minting point mints only a validator-passed item too.
      'src/engine/itemGenerator/rewardMinting.ts',
    ],
    verifiedLive: {
      date: '2026-09-27',
      evidence:
        'THR-1570. The gate (`itemGenerator/__tests__/itemGenerator.gate.test.ts`) generates seeds 7/42/99 × every band × both origins × 12 items and every signature of every core at every legal band, mints each into a three-mortal test world and reads every effect back through the real readers (`resolveEffectModifiers`, `collectStatContributions`, `getActiveRuleOverride`, `isImmuneToAnyTag`, `checkAndFireActionTriggers`, `tickEffects`, `applySuppressions`, …): zero validator problems, zero read-back failures, zero rerolls, all 19 cores fire. A control batch of eight deliberately dishonest items (a fight bonus on Iron, a trigger on `rest`, a rule nothing reads, an immunity to nothing, an unread hex overlay, a condition that does not exist, breakable with nothing that breaks it, a bonus over the cap) all fail. Live: seed 99 medium mints four generated masterworks in 150 ticks and seed 42 two by tick 220, zero `item.generate_fallback`.',
    },
  },
  {
    id: 't1-undertaking-objects-feed-existing-economies',
    producerSystem: AMBITIONS,
    consumerSystem: ATTACHMENTS,
    intent:
      "A tier-1 undertaking's product is written into an economy that already has consumers — never into a private score only the producing system reads.",
    ulTerms: ['Undertaking'],
    // The contract is about *destination*, not about the ops existing. Each of the six
    // T1 mutation ops writes a shape some other system already consumes: clues the ruins
    // layer converges to familiarity, treasure maps `treasureMapConsumption` spends,
    // `knows_secret_of` holds that Secrets & Favors presses into `owes_favor` debts, and
    // artifacts the attachment layer carries. A find only the finder can read is a
    // counter, not a kind — which is the whole distinction this row guards.
    // The symbols are the graph shapes, not the op functions — deliberately, and the
    // generator caught the first draft for naming the functions. Consumers never import
    // these ops; they read the edges and possessions the ops write. Declaring the
    // functions made the row classify LEAKED with "declared read sites empty", which was
    // an accurate description of a contract stated in the wrong currency: the interface
    // here *is* the shape, so the shape is what must appear at both ends.
    mechanism: {
      kind: 'edge-prop',
      symbols: [
        'knows_clue_of',
        'knows_secret_of',
        'owes_favor',
        'consumeOnEvent',
        'possesses',
      ],
      module: 'src/engine/strategicGraphOps.ts',
    },
    writeSites: [
      'src/engine/strategicGraphOps.ts',
      'src/engine/strategicActionLifecycle.ts',
    ],
    readSites: [
      'src/engine/treasureMapConsumption.ts',
      'src/engine/socialLeverage.ts',
      'src/engine/ruins/clueLifecycle.ts',
      'src/engine/agentAttachments.ts',
    ],
    verifiedLive: {
      date: '2026-08-27',
      evidence:
        "THR-1297 slice 5. Six ops carry the five T1 kinds' objects, and each writes a shape an existing system consumes rather than a property only the producer reads. `mintLeverageMark` is a dedicated op rather than a `create_relation_edge` call precisely because that primitive stamps only `establishedTick` while `knows_secret_of` declares five required properties — a mark routed through the generic maker would warn on the schema every time and arrive without the fields the economy presses. Proven live on seed 99 at 150 ticks, the whole arc organically: cultivate 8 completed → 5 marks minted → press 7 completed → 6 `owes_favor` debts → burn 7; plus 4 treasure maps and 2 clues from the chart arc and 18 cache exposures. Non-vacuous by `src/engine/__tests__/undertakingT1Kinds.test.ts` (21 tests), which asserts every property each edge's schema row declares required rather than merely that an edge appeared — falsified 2-of-19 red by dropping `revealed` from the mark and by stubbing `pressTheMark`'s no-mark guard, and 1-of-21 by restoring a non-canonical `subcategory`. **Two findings recorded on the row because they are the reason it is worded around destinations.** Both artifact writers first shipped `subcategory: 'tool'` with a string `tier`; neither value exists (`PossessionSubcategory` has seven members, `AttachmentTier` is numeric 1–4), nothing threw, and `getAttachmentArtUrl` simply returned `null` forever — the items would have rendered as blank plates on every possession surface, and the seeded-world coverage test caught it only because that world happened to mint a chart and no masterwork. And `press_the_mark` completed 3 times against 3 strangers minting 0 debts, because its target rule selected on role while its resolution required a held mark: selection and resolution disagreeing silently, fixed by a `withEdgeFromActor` filter on the target rule. Full suite 18713 green; ratchet 2973 unchanged; build 10.44s; 30-tick seed-42 smoke reached tick 30, 377 agents.",
    },
  },

  // ── The owed readers (THR-1428) ───────────────────────────────────────────
  // Two destinations that did not exist before: what a mortal holds now pays them,
  // and a settlement a mortal razed becomes somewhere the delve layer will admit.
  {
    id: 'freehold-income-pays-mortal-holders',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      'What a mortal holds yields to them: a seized route tolls, a freehold pays, a controlled Location tithes — so taking something that produces is worth taking, and the wealth it moves is visible to the player as a word.',
    ulTerms: ['Freehold', 'Undertaking'],
    // Shape, not function — and the generator caught the first draft naming the pass,
    // the same way it caught the T1 row above. No consumer imports `payHoldingIncome`;
    // they read the `wealth` the pass moved and the reason it stamped. Declaring the
    // function classified this LEAKED with "declared read sites empty", which was an
    // accurate description of a contract stated in the wrong currency: the interface
    // here *is* the property, so the property is what must appear at both ends.
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'lastWealthReason'],
      module: 'src/engine/holdingIncome.ts',
    },
    writeSites: [
      'src/engine/holdingIncome.ts',
      'src/engine/orchestrator.ts',
    ],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
      'src/engine/views/subjects/factionRows.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        "THR-1428 R3. The pass runs as the `holding_income` inline phase between `trade_route_decay` and `prosperity`, paying through `applyWealthDelta` and emitting `wealth_delta` with the new `'location_tithe'` reason; the read end is the **Means** tier word on the live agent sheet (`OverviewTab`) and the faction sheet, plus `__DEBUG.getHoldingIncome`. Non-vacuous by `src/engine/__tests__/holdingIncome.test.ts` (10 tests), which falsifies the mortals-only rule with a faction and a mortal each controlling an identical settlement in one world — a pass that paid everybody fails there rather than passing on an empty faction population. **Honest limit recorded on the row:** the *live* population is zero while `UNDERTAKING_MODEL === 'templates'` — measured on seed 42 medium at tick 150: 0 `owns` edges, 0 strategic `controls`, 0 seized routes, because nothing enumerates the cells that create holdings until the flip (THR-1403). The reader is correct and falsified; it has nothing to pay yet, and that is a supply fact about the producing cells, not a defect in this row.",
    },
  },
  // THR-1936 S1 — a mortal's Means gets its active half: the money encounters write it
  // by band, and every decider is born with some.
  {
    id: 'encounter-outcomes-write-mortal-means',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      "A money encounter pays or costs the mortal who took it by how the dice fell: the template's outcome table writes their Means once, at the roll, through the one funnel, and the sheet and the aftermath say what it did in words.",
    ulTerms: ['Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'lastWealthReason'],
      module: 'src/engine/mortalMeans.ts',
    },
    writeSites: [
      'src/engine/mortalMeans.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
    ],
  },
  {
    id: 'deciders-born-with-means',
    producerSystem: WORLDGEN,
    consumerSystem: ECONOMY,
    intent:
      'Every mortal who makes choices starts the world with the Means of their walk of life, shifted by how well their home town lives, so the sheet shows Means for every decider and the money encounters have something to move.',
    ulTerms: ['Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'lastWealthReason'],
      module: 'src/engine/mortalMeans.ts',
    },
    writeSites: [
      'src/engine/mortalMeans.ts',
      'src/engine/gameInit.ts',
    ],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
      'src/engine/holdingIncome.ts',
    ],
  },
  {
    // THR-1953 (mortal wealth S3) — the world halves of the money-encounter outcome table.
    id: 'encounter-outcomes-move-the-town',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      "A money encounter moves the town it happened in by how the dice fell: the outcome table's `economy_shift` writes the settlement's prosperity, unrest or stock of a good, or the volume on its busiest lane, once at the roll, and the aftermath names the move in the town page's own words.",
    ulTerms: ['Prosperity', 'Unrest'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['prosperity', 'unrest', 'resources', 'volume'],
      module: 'src/engine/economyShift.ts',
    },
    writeSites: [
      'src/engine/economyShift.ts',
      'src/engine/encounterAftermath.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    readSites: [
      'src/engine/phaseProsperity.ts',
      'src/engine/resourceEconomy.ts',
      'src/engine/phaseTradeRouteDecay.ts',
      'src/engine/castEconomyReceipt.ts',
    ],
  },
  {
    // THR-2046 — a road's encounters write to that road. Extends the S3 lane row: the
    // write lands on the encounter's own lane (its seed's), and two quantities mark or
    // clear a threat and strike a toll on it.
    id: 'encounter-outcomes-write-their-road',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      "An encounter on a road writes that road: the outcome table's lane rows land on the lane its seed carried (else the town's busiest, or its first threatened lane for a clear), `lane_threat` marks it threatened or clears it (never a blockade), and `lane_toll` sets `controlledBy` to the faction that holds the town, else the acting mortal. Prosperity, the purse and holding tolls, army supply, lane traffic, the trade lens and the receipt read the result.",
    ulTerms: ['Prosperity'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['threatened', 'threatenedSinceTick', 'controlledBy', 'volume'],
      module: 'src/engine/economyShift.ts',
    },
    writeSites: [
      'src/engine/economyShift.ts',
      'src/engine/encounterAftermath.ts',
    ],
    readSites: [
      'src/engine/phaseProsperity.ts',
      'src/engine/factionPurse/income.ts',
      'src/engine/holdingIncome.ts',
      'src/engine/armySupply.ts',
      'src/engine/tradeRoute.ts',
      'src/engine/views/lenses/tradeLens.ts',
      'src/engine/castEconomyReceipt.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
  },
  {
    // THR-2046 — a route-event seed remembers its lane, re-validated at spawn.
    id: 'route-event-seed-carries-lane',
    producerSystem: ECONOMY,
    consumerSystem: ENCOUNTERS,
    intent:
      'The route-event phase plants each lane event with the lane it is about (`PendingEncounterSeed.laneEdgeId`); seed evaluation re-checks the lane is still a live trades_with edge and puts it on the spawned action (`UnifiedAction.laneEdgeId`), which the outcome table writes.',
    ulTerms: [],
    mechanism: {
      kind: 'state-field',
      symbols: ['laneEdgeId', 'resolveSeedLane'],
      module: 'src/engine/encounterSeeding.ts',
    },
    writeSites: [
      'src/engine/phases/routeEvents.ts',
      'src/engine/encounterSeeding.ts',
    ],
    readSites: [
      'src/engine/encounterAftermath.ts',
      'src/engine/unifiedActionResolution.ts',
      'src/debug-bridge.ts',
    ],
  },
  {
    // THR-1953 (mortal wealth S3) — the purse rows: coin a mortal pays reaches a faction.
    id: 'encounter-outcomes-fill-faction-purse',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      "The coin a mortal pays in a money encounter goes somewhere: a levy or tithe to the realm the ground belongs to, a toll or fee to the mercenary company, a failed rescue out of a guild's purse. The outcome table's `purse` row moves the faction's treasury through applyTreasuryDelta, the purse's one funnel.",
    ulTerms: ['Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'applyTreasuryDelta'],
      module: 'src/engine/economyShift.ts',
    },
    writeSites: [
      'src/engine/economyShift.ts',
      'src/engine/encounterAftermath.ts',
    ],
    readSites: [
      'src/engine/factionPurse.ts',
      'src/engine/views/subjects/factionRows.ts',
    ],
  },
  {
    // THR-1952 (mortal wealth S2) — Means becomes a want. Paying work is derived from
    // the encounters' own outcome tables (Law 42), so the content row is what makes an
    // encounter count; the multiplier weighs what is chosen, never the odds (Law 20).
    id: 'mortal-means-steers-board',
    producerSystem: ECONOMY,
    consumerSystem: AMBITIONS,
    intent:
      "A poor or greedy mortal leans toward work that pays: the decision board multiplies an encounter whose outcome table pays its actor, and an earning undertaking cell, by the mortal's Means want; a Wealthy mortal who is not greedy turns away from it.",
    ulTerms: ['Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'axiologicalProfile', 'meansMultiplier', 'meansWant'],
      module: 'src/engine/mortalMeans.ts',
    },
    writeSites: [
      'src/engine/mortalMeans.ts',
      'src/engine/encounterAftermath.ts',
    ],
    readSites: [
      'src/engine/decisionBoard.ts',
      'src/engine/phaseAgentDecision.ts',
    ],
  },
  {
    id: 'yield-is-a-verb',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      "Holding something pays a trickle; *working* it pays a lump. A mortal who holds a Location can harvest it — at a cost to the town and to how the town sees them — and a mortal who holds a lane can widen what it carries, so the economy the holding cells reach into is worth reaching into rather than a number that only ever accrues.",
    ulTerms: ['Freehold', 'Undertaking'],
    // Shape, not function — the same lesson the freehold row above records. No consumer
    // imports `drawYield` or `raiseRouteVolume`; the economy reads the `wealth` the
    // harvest banked, the cause it stamped, and the `volume` the expansion wrote.
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'lastWealthReason', 'volume'],
      module: 'src/engine/yieldOps.ts',
    },
    writeSites: [
      'src/engine/yieldOps.ts',
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/holdingIncome.ts',
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
    ],
    verifiedLive: {
      date: '2026-09-10',
      evidence:
        "**THR-1450 — the producing half was dead on arrival and is now live.** For its whole life this row's harvest banked **zero**: `use × Location` is an instant cell, its completion carried no band, and `yieldBandScale` read that absence as the failure arm and multiplied the lump by 0 — so the town paid prosperity and the holder paid standing on every harvest, and the wealth this contract exists to move never moved. The unit test below did not catch it because it falsifies the *band* arm correctly and the defect was in what the *caller* passed. Fixed at the boundary (`INSTANT_COMPLETION_BAND`), and re-verified live as a controlled arm: identical seed-42 medium world, identical grants, 150 ticks, `use × location` completing 4 × either way — **5** `draw_yield` `wealth_delta` traces with the fix, **0** without. `drawYield` emits that trace only when `lump > 0`, so each one is a banked lump. THR-1439's original evidence, still true: `drawYield` banks its lump through `bankWealth` — the funnel extracted from `payHoldingIncome` in the same PR, so the active harvest and the passive tithe stamp one cause vocabulary rather than two — and emits `wealth_delta` with the new `'draw_yield'` reason, which `describeWealthSource` turns into the Means tooltip's *a tithe drawn by their own hand*. `raiseRouteVolume` writes `volume` and `lastTraded` on the lane's `trades_with` edge, which `collectHoldingPayments` reads to scale the toll and the decay clock reads to stay alive. Non-vacuous by `src/engine/__tests__/yieldOps.test.ts`, which falsifies the band arm by asserting a `failure` harvest moved prosperity and standing while moving no wealth — a semantic that paid on every band fails there rather than passing on an unexercised arm. **Honest limit, measured rather than inherited (THR-1450):** the population is not merely thin early, it is ~absent throughout. At tick 30 on seed 42 medium, 114 of 117 `controls` edges are faction-held and the 3 individual-held Locations are two wilderness hexes and a ruin — none carrying a `prosperity` value at all — while top prosperity anywhere is ~45 and the median is 10. `use` requires ownership `own` from the actor's side, so essentially no mortal is ever positioned to harvest a healthy town, and the live proof above had to reassign holdings to construct one. The reader is correct and now actually pays; what it still lacks is holders. That is the supply gap THR-1287's census recorded, not a defect in this row.",
    },
  },
  {
    id: 'ruined-settlement-joins-delve-layer',
    producerSystem: AMBITIONS,
    consumerSystem: RUINS,
    intent:
      "A settlement a mortal razed becomes somewhere to explore: it carries a depth banded from what it used to be, and the delve layer admits it once the dust has settled — so a warlord's destruction feeds a wanderer's delve rather than ending the story of that place.",
    ulTerms: ['Undertaking'],
    // Shape, not function: the delve admission scan reads node properties off the ruin,
    // never an import from the producing cell. Naming the semantic would classify LEAKED
    // for the same reason the T1 row above records — the interface here *is* the shape.
    mechanism: {
      kind: 'node-prop',
      symbols: ['ruinMagnitude', 'ruinedTick', 'locationSubtype'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: [
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/ruins/delveVariant.ts',
    ],
    verifiedLive: {
      date: '2026-09-07',
      evidence:
        "THR-1428 R2. The `destroy × Location` semantic stamps `ruinMagnitude` from `RUINED_SETTLEMENT_MAGNITUDE_BY_SUBTYPE`; `phaseDelveAdmission` widens its filter from `locationType === 'elder_ruin'` to also admit a `ruins`-subtype Location once `ruinedTick + RUINED_SETTLEMENT_DELVE_DECAY_TICKS <= tick`, with the located-clue requirement unchanged. Non-vacuous by four tests in `src/engine/ruins/__tests__/delveVariant.test.ts` that assert the admit arm, the still-fresh refuse arm, the worldgen-ruin refuse arm (no `ruinedTick`) and the narrowed-clue refuse arm — a scan that admitted every `ruins` location passes the first alone, one that admitted none passes the second alone. **`sphereAlignment` is deliberately not written:** the plan named a new `ruinSphereAlignment`, but `delveVariant` reads `sphereAlignment`, so the new name would have been another write nobody reads; the existing property is carried through untouched and a settlement without one takes the vault archetype.",
    },
  },

  // ── Physical Conflict — the fight block (THR-1538, plan 2026-09-23-fight-block §4–6) ──
  // Two rows the plan's Interface impact table assigns to FB2. No `verifiedLive`:
  // no shipped template carries a fight block until FB7, so the evidence today is
  // `src/engine/fights/__tests__/fightState.test.ts` alone — UNVERIFIED-OK is honest.
  {
    id: 'fight-writes-opponent-clock',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      "Every blow a fighter lands fills the opponent's clock, and the next fight reads where it was left — a monster worn down by one hero is closer to falling for the next, recovering only with time.",
    ulTerms: ['Fight Clock'],
    // A monster's clock is persistent (`monsterState` on its node, minted by plan doc 3's M1);
    // a mortal's is per-fight and crosses between fights only through the mailbox prop.
    mechanism: {
      kind: 'node-prop',
      symbols: ['advanceFightClock', 'monsterState', 'FIGHT_CLOCK_MAILBOX_PROP'],
      module: 'src/engine/fights/fightClock.ts',
    },
    writeSites: ['src/engine/fights/fightClock.ts'],
    readSites: ['src/engine/fights/opponentCard.ts', 'src/engine/unifiedActionResolution.ts'],
  },
  // ── The fight on screen F2 (THR-1551, plan 2026-09-23-fight-on-screen § Interface impact) ──
  // "fight state → veil": the opponent header reads the fight's own state and the
  // opponent's card; it writes nothing.
  {
    id: 'fight-state-shows-on-veil',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      "A fight the player watches shows who the mortal is facing and how close it is to falling: the veil reads the fight's clock and the opponent's card, so the pips and the word on screen are the clock the next blow will fill.",
    ulTerms: ['Fight Clock', 'Opponent Card'],
    mechanism: {
      kind: 'function',
      symbols: ['buildOpponentHeaderModel', 'readOpponentCard', 'fightState'],
      module: 'src/engine/views/stage/buildOpponentHeaderModel.ts',
    },
    writeSites: ['src/engine/fights/fightState.ts', 'src/engine/fights/fightClock.ts'],
    readSites: [
      'src/engine/views/stage/buildOpponentHeaderModel.ts',
      'src/components/Game/encounter-stage/OpponentHeader.tsx',
    ],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        "THR-1551 F2. Review route `?view=game&seeded&size=medium`, `tick(60)`, `spawnFight('Ryx')` (major lair, blight family): `getOpponentHeaderModel('ua_116').name === 'Ryx'`, sentence \"A walking rot that spreads where it goes. Fearsome to face, a fair match.\", clock 4 square pips at 14px, word \"untouched\", no threat whisper, hand unscrolled at 1920×1080 (`Docs/evidence/thr-1551/`). Non-vacuous by `src/components/Game/encounter-stage/__tests__/opponentHeaderF2.test.tsx`: the nerve step's word equals the first exchange's after a real `executeStepResult` with a pending recovery (a raw read would say \"failing\"), and the word tracks `fightState.clockNow` once the fight exists.",
    },
  },
  // ── The fight on screen F3 (THR-1553, plan 2026-09-23-fight-on-screen § Interface impact) ──
  // "fight endings → consequence chips": the aftermath's chip block reads the resolved
  // action's `fightState` (ending, lairOutcome, conditionsApplied, storiedClimbs, the
  // clock) and, since THR-1561, a duel's `opponentEnding` (the loser slain, or spared with a
  // grudge against the fighter). It writes nothing.
  {
    id: 'fight-endings-show-as-chips',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      "A fight's ending says what it did in the game's own chips — a beast slain or worn down, a den cleared, a scar, a trophy, a grudge, a town's gratitude — each drawn only from what the fight's writers recorded, so a chip on screen is a mark the world really carries.",
    ulTerms: ['Fight Clock', 'SCAR', 'BOND', 'BOON', 'PATH'],
    mechanism: {
      kind: 'function',
      symbols: ['buildFightChanges', 'fightState'],
      module: 'src/engine/views/stage/buildFightChanges.ts',
    },
    writeSites: [
      'src/engine/fights/fightState.ts',
      'src/engine/fights/fightEnding.ts',
      'src/engine/unifiedActionResolution.ts',
    ],
    readSites: [
      'src/engine/views/stage/buildFightChanges.ts',
      'src/engine/views/stage/buildUnifiedEncounterStageModel.ts',
    ],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        "THR-1553 F3. Review route `?view=game&seeded&size=medium`, ticked past 60, `spawnFight(Krenn, { clockFilled: 3, outcome: 'critical_success' })` (major lair), stepped through the veil with \"Let fate decide\": the aftermath rendered PATH · KRENN \"Krenn was slain.\" ◆ slain and PATH · THE KINDLED WARREN \"The Kindled Warren is cleared.\" ◆ cleared, plus BOON inspired and BOON Prayer Scroll (the trophy); every `getFightChips('ua_227')` sentence was in the DOM (`Docs/evidence/thr-1553/`). Non-vacuous by `src/components/Game/encounter-stage/adapters/__tests__/buildFightChanges.test.ts`: each chip is absent when its field is absent, and the adapter's aftermath carries the chips from a real `buildUnifiedEncounterStageModel`. THR-1561 (a duel's loser): `?view=game&seeded&size=medium&forceencounters`, tick 10, `spawnDuel('Corran', …, { courtPosition: 'the_first' })` → `ua_31`, where `opponentEnding` was spared with `grudgeWritten`; the aftermath drew BOND · NESRIN \"Nesrin holds a grudge against Corran.\" ▼ (`Docs/evidence/thr-1561/`).",
    },
  },
  // ── The fight on screen F4 (THR-1552, plan 2026-09-23-fight-on-screen § Interface impact) ──
  // "monster card → sidebar": the lair card reads the monster's card, its recovered clock,
  // `temperShown`, and — for a slain beast — the retained elite's `lairId` and the sheet's
  // own death reading. It writes nothing.
  {
    id: 'monster-card-shows-on-lair',
    producerSystem: RUINS,
    consumerSystem: NARRATIVE,
    intent:
      "A lair tells the player what lives there and how close it is to falling — a sentence, square pips and a word — and once the beast is felled it says so, naming the slayer only when the beast's own sheet does.",
    ulTerms: ['Opponent Card', 'Fight Clock', 'Temper'],
    mechanism: {
      kind: 'function',
      symbols: ['buildLairMonsterCardModel', 'readOpponentCard', 'monsterState', 'getAgentInfoCard'],
      module: 'src/engine/views/stage/buildLairMonsterCardModel.ts',
    },
    writeSites: [
      'src/engine/monsters/monsterCard.ts',
      'src/engine/fights/fightClock.ts',
      'src/engine/agentLifecycle.ts',
    ],
    readSites: [
      'src/engine/views/stage/buildLairMonsterCardModel.ts',
      // THR-1992: the lair's place page (lair_monster) and the land page's Lair row.
      'src/engine/views/subjects/placeRows.ts',
      'src/engine/views/landIndex.ts',
    ],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        "THR-1552 F4. Review route `?view=game&seeded&size=medium&nofog`, `tick(60)`: lair_0's card reads \"Ryx — A walking rot that spreads where it goes. Fearsome to face, a fair match.\" with 4 square pips at 14px and \"untouched\"; stored clock 2/4 reads \"half-broken\"; `spawnFight('Ryx', { clockFilled: 3, outcome: 'critical_success' })` played through the veil fells Ryx, lair_0 becomes a cleared lair, and the Cleared Lair Section reads \"slain by Vara\". At tick 100, `spawnFight('elite_lair_10_50', …)` fells Druja at the legendary lair_10, whose `namedEliteId` is then gone: the lair block finds her by reverse lookup on `lairId` and reads \"slain by Vara\" (`Docs/evidence/thr-1552/`). `getLairMonsterCard` matched `listMonsters` on every field it shares. Non-vacuous by `src/components/Game/lair/__tests__/lairMonsterF4.test.tsx`: the temper clause is absent before a fight and present after one; \"slain by\" renders when `getAgentInfoCard(...).death.by` is set and not when it is absent.",
    },
  },
  {
    id: 'fight-result-keys-aftermath-variants',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'How a fight ended — overcome, routed, struck down, broke off — picks the ending the player reads, through the same choice memory an authored fork uses, without any step owning the slot.',
    ulTerms: ['Fight Result'],
    // The result memory sits at `fightResultIndex(steps)` (one past the last step), so no
    // `branchOnStep` fixture on a real step can collide with it.
    mechanism: {
      kind: 'function',
      symbols: ['withFightResultMemory', 'fightResultIndex'],
      module: 'src/engine/fights/fightState.ts',
    },
    // The read is `finalizeFightEnd` (fightOutcome.ts), which stamps the memory before
    // `resolveAftermathVariant` reads `choiceHistory` in unifiedActionResolution.ts.
    writeSites: ['src/engine/fights/fightState.ts'],
    readSites: ['src/engine/fights/fightOutcome.ts'],
  },
  // ── Physical Conflict — monsters as opponents (THR-1544, plan 2026-09-23-monsters-as-opponents
  // M1) — the plan's Interface impact row "lair escalation → monster card". The lair's
  // escalation writes the card; the fight's opponent reader and the monster listing read it.
  {
    id: 'lair-escalation-mints-monster-card',
    producerSystem: RUINS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A lair that grows a named beast gives it a fighting card — its family's Dread, Might, clock and temper — and a legendary lair hardens it, so the beast a hero faces is the beast the den made.",
    ulTerms: ['Opponent Card', 'Temper'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['mintMonsterCard', 'hardenMonsterCard', 'monsterState'],
      module: 'src/engine/monsters/monsterCard.ts',
    },
    writeSites: ['src/engine/monsters/monsterCard.ts', 'src/engine/lairEscalation.ts'],
    readSites: ['src/engine/fights/opponentCard.ts', 'src/engine/monsters/listMonsters.ts'],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        'THR-1544 M1. Seed 42 medium, 120 ticks, CLI `monsters`: 14 monsters listed, every one carrying a card (14/14) — blight, stormkin, behemoth and golem families, all legendary by then, so every card also shows the hardening (clock 5, Dread one word up). Non-vacuous by `src/engine/monsters/__tests__/monsterCard.test.ts`: each of the eight families is minted and then read back through `readOpponentCard` with `source: \'monsterState\'` and the family\'s temper from the `trait.temper.*` edge; the real `phaseLairEscalation` both mints and hardens; a foundation-sphere lair falls back to the Force family; a graph with no temper definitions mints the card and skips the edge.',
    },
  },
  // ── Monsters M2 (THR-1545, plan 2026-09-23-monsters-as-opponents §4) — the plan's
  // Interface impact row "lair + monster → encounter draw". The lair's escalation names
  // its elite; the draw gate and the hunt's cast read the name and the living body.
  {
    id: 'lair-monster-gates-the-hunt',
    producerSystem: RUINS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A hunt for a lair's named beast is offered only where that beast still lives, and the hunt fights that very creature: the draw reads the lair's `namedEliteId` and the monster's life, and the hunt's cast binds the living monster standing in the lair — never a body, never someone made up to fill the part.",
    ulTerms: ['Opponent Card'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['namedEliteId', 'liveLairMonsterAt', 'requiresLiveMonster', 'matchProperty'],
      module: 'src/engine/monsters/liveMonster.ts',
    },
    writeSites: ['src/engine/lairEscalation.ts'],
    readSites: [
      'src/engine/monsters/liveMonster.ts',
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/unifiedCandidates.ts',
      'src/engine/encounterSupportBundle.ts',
    ],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        'THR-1545 M2. Seed 42 medium, tick 55 (`lair_0` is major, `namedEliteId: elite_lair_0_50`), the hero placed at `lair_0`: CLI `spawn encounter @hero monster.hunt.named_elite` binds `beast` → `elite_lair_0_50`, and the fight reads it — `fight.step: monster.hunt.named_elite nerve vs elite_lair_0_50 (monsterState)`, `fight.end … → routed clock 0/4`. The same spawn with the hero off the lair binds nothing and ends `broke_off` / `no_opponent`, never the target. Non-vacuous by `src/engine/monsters/__tests__/monstersInScenes.test.ts`: the gate hides the hunt at a lair whose elite is dead or absent on both draw paths and offers it where the elite lives; `matchProperty` binds the living monster, never a deceased one, and never mints; both death windows end the fight `no_opponent` / `opponent_gone`.',
    },
  },
  // ── Monsters M3 (THR-1546, plan 2026-09-23-monsters-as-opponents §5) — the plan's
  // Interface impact row "fight → lair clearing": a second writer to `clearingProgress`
  // / `clearLair`, beside THR-1319's presence press. The existing readers of both
  // (the presence pass, reinfestation, army attrition, the sidebar) read what it writes.
  {
    id: 'fight-fells-monster-clears-lair',
    producerSystem: ENCOUNTERS,
    consumerSystem: RUINS,
    intent:
      "Felling a lair's monster in a fight is what takes the den: at major the lair falls to the victor's faction; at legendary the den outlives its beast but is worn halfway down; driving the beast off wears it a little. A warded or already-dead beast credits nothing.",
    ulTerms: ['Opponent Card'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['monsterLairBranch', 'clearLair', 'clearingProgress', 'lairOutcome'],
      module: 'src/engine/monsters/monsterFelling.ts',
    },
    writeSites: ['src/engine/monsters/monsterFelling.ts'],
    readSites: ['src/engine/lairClearing.ts', 'src/engine/lairEscalation.ts'],
  },
  // ── Monsters M4 (THR-1547, plan 2026-09-23-monsters-as-opponents §6) — the plan's
  // Interface impact row "movement arrival → fight spawn". The arrival branch reads the
  // lair's elite and spawns the confront into the unified-action pipeline, which runs it.
  {
    id: 'lair-arrival-spawns-confront',
    producerSystem: WORLDGEN,
    consumerSystem: ENCOUNTERS,
    intent:
      "A mortal who ends a journey in a lair whose beast still lives is confronted by it — the fight starts on arrival, never for passing through or for sharing the hex, never for the god's avatar, and never a second time for a mortal who came to hunt it.",
    ulTerms: ['Opponent Card'],
    mechanism: {
      kind: 'state-field',
      symbols: ['checkLairArrival', 'fightCooldowns', 'fightPairKey', 'fight.lair.confront'],
      module: 'src/engine/monsters/lairArrivalTrigger.ts',
    },
    writeSites: ['src/engine/phaseMovement.ts'],
    // The confront the spawn runs, and the trigger's own cooldown read on the next arrival.
    readSites: ['src/data/encounters/fight-lair-confront.ts', 'src/engine/monsters/lairArrivalTrigger.ts'],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        'THR-1547 M4. Seed 42 medium, tick 100, an idle mortal (ind_0) sent to end a journey at the legendary lair_0: the arrival traces `fight.trigger` spawned (`ua_167` vs `elite_lair_0_50`), writes `fightCooldowns["elite_lair_0_50|ind_0"] = 126`, and the fight runs — three `fight.step` traces against `elite_lair_0_50`, then `fight.end … broke_off`. Natural play spawns none in 200 ticks on seeds 42 and 99: lairs have no `adjacent` / `road` edges, so no path ends at one; mortals only cross lair nodes as road waypoints, which by design do not trigger. Non-vacuous by `src/engine/monsters/__tests__/lairArrivalTrigger.test.ts` (17): arrival at the lair and at a place inside it spawns, hex co-presence and mid-road steps do not, and each skip reason (cooldown, busy, monster_dead, avatar, arriving_for_hunt) is asserted through the real `phaseMovement`.',
    },
  },
  // ── Duels E3 (THR-1558, plan 2026-09-23-mortal-duels §6) — the plan's Interface impact
  // row "colocation → fight spawn (grudge)". The colocation phase reads injury-class
  // `hostile_to` edges between co-located mortals and spawns the duel into the
  // unified-action pipeline, which runs it. Natural play on seeds 42 and 99 writes no
  // injury-class grudge between two individuals in 200 ticks, so the live evidence is
  // an injected run — recorded as such.
  {
    id: 'colocated-grudge-spawns-duel',
    producerSystem: AMBITIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      "Two mortals who share a grudge born of a real injury, standing in the same place and neither busy, may come to blows: the colocation phase rolls for it on the pair's own stream and spawns Old Blood between them. An old quarrel never does, the god's avatar never duels, a threaded mortal is always the actor, and a pair waits `GRUDGE_DUEL_COOLDOWN_TICKS` between duels.",
    ulTerms: ['Grudge', 'Duel'],
    mechanism: {
      kind: 'state-field',
      symbols: ['runGrudgeDuels', 'isInjuryProvenance', 'fightCooldowns', 'fight.duel.grudge'],
      module: 'src/engine/fights/grudgeDuelTrigger.ts',
    },
    writeSites: ['src/engine/phaseColocationDetection.ts'],
    // The duel the spawn runs, and the busy set that holds both duellists from the spawn.
    readSites: ['src/data/encounters/fight-duel-grudge.ts', 'src/engine/fights/fightParticipants.ts'],
    verifiedLive: {
      date: '2026-09-25',
      evidence:
        'THR-1558 E3. `npm run check:grudge-duels -- --inject 40` (seed 42 medium, 200 ticks, 40 `blood_drawn` pairs written at tick 0 through the real `writeGrudge`): the colocation phase traces `fight.trigger` source `grudge` spawned from tick 2 (`npc_198 → npc_200`, chance 0.050, roll 0.014, `ua_6`); 67 spawned duels across 33 pairs all ran to a `fight.end` (overcome 25, broke_off 19, yielded 14, struck_down 5, routed 4, separated 0); the most-duelled pair duelled 3 times, at `GRUDGE_DUEL_REPEAT_CEILING`. Natural play without injection spawns none: seeds 42 and 99 write no injury-class grudge between two individuals in 200 ticks (their `hostile_to` edges are excommunication, old quarrels, covet rivalries and group engagements). Non-vacuous by `src/engine/fights/__tests__/grudgeDuelTrigger.test.ts` (21).',
    },
  },
  // ── Fight endings D1 (THR-1548, plan 2026-09-23-defeat-and-victory §1–3) — the plan's
  // Interface impact rows "fight → grudges" (extend with `blood_drawn`), "fight → reactive
  // loop" (add: a non-undertaking source) and "fight → reputation" (humiliation). The
  // death funnel row is the funnel's own; D1 is one more caller of it. No `verifiedLive`:
  // the evidence today is `src/engine/fights/__tests__/fightEndingD1.test.ts`.
  {
    id: 'fight-mauling-writes-blood-drawn-grudge',
    producerSystem: ENCOUNTERS,
    consumerSystem: AMBITIONS,
    intent:
      'A mortal struck down in a fight who lives carries Scarred and a grudge against whoever did it, beast or mortal — an injury, so the motive gate reads it as a grudge and the scarred may one day plot back.',
    ulTerms: ['Grudge', 'Struck down', 'Scarred'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['hostile_to', 'blood_drawn', 'GRUDGE_PROVENANCE', 'writeMauled'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts', 'src/engine/grievance/grudgeEdge.ts'],
    readSites: ['src/engine/undertakingMotive.ts', 'src/engine/agentDetail.ts', 'src/data/grievance-prose.ts'],
  },
  {
    id: 'fight-death-feeds-reactive-loop',
    producerSystem: ENCOUNTERS,
    consumerSystem: AMBITIONS,
    intent:
      'A mortal killed in a fight is a killing with a culprit, written into the reactive loop in exactly the plot\'s shape — the dead\'s bonds take it up, the omen agenda can portend it, and the receipt credits it — never a death nobody answers.',
    ulTerms: ['Struck down', 'Grievance'],
    mechanism: {
      kind: 'function',
      symbols: ['killStruckDownFighter', 'createUndertakingOutcomeNode', 'named_death', 'undertaking_outcome'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts', 'src/engine/grievance/undertakingOutcomeNode.ts'],
    readSites: ['src/engine/ambitionTick.ts', 'src/engine/phaseOmenAgenda.ts'],
  },
  {
    id: 'fight-yield-humiliates-at-home',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'Yielding to another person costs a mortal face with their home settlement; yielding to a beast costs nothing, because there is nobody to tell.',
    ulTerms: ['Struck down'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['reputation_with', 'applyReputationWithDelta', 'fight_humiliation'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts'],
    readSites: ['src/engine/reputation.ts'],
  },
  // ── Duels E2 (THR-1557, plan 2026-09-23-mortal-duels §5) — the plan's Interface impact
  // row "fight → endings (victor mercy, opponent-side faces)": an extension of D1/D2's
  // writers, not a new writer. The victor's personality decides a beaten loser's fate.
  // No `verifiedLive`: the evidence is src/engine/fights/__tests__/duelE2.test.ts.
  {
    id: 'duel-victor-mercy-decides-loser-fate',
    producerSystem: TRAITS,
    consumerSystem: ENCOUNTERS,
    intent:
      'When one mortal beats another in a duel, the victor\'s own mercy or ruthlessness decides whether the loser walks away scarred or is finished — the god\'s hand weighs in only when the victor is the god\'s own mortal, and a loser who yielded or fled is never killed.',
    ulTerms: ['Struck down', 'Scarred', 'Grudge'],
    mechanism: {
      kind: 'function',
      symbols: ['decideBeatenDuellist', 'readLiveAxisLean', 'mercy_ruthlessness', 'opponentEnding'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts'],
    readSites: ['src/engine/encounters/branchDecision.ts', 'src/engine/fights/fightEnding.ts'],
  },
  // ── Fight endings D2 (THR-1549, plan 2026-09-23-defeat-and-victory §4–5) — the plan's
  // Interface impact rows "fight → reward pool" (a new caller of drawSeededReward),
  // "fight → reputation" (gratitude, standing) and "fight → chronicle" (the fight_ended
  // tick event). No `verifiedLive`: the evidence is fightEndingD2.test.ts plus the CLI run
  // recorded in Docs/status/2026-09-25-thr-1549.md.
  {
    id: 'fight-victory-draws-trophy',
    producerSystem: ENCOUNTERS,
    consumerSystem: ATTACHMENTS,
    intent:
      'Felling a lair\x27s beast, or bargaining with it, hands the victor a trophy from the den through the one reward draw every prize runs through — so a blessing on the victor\x27s luck improves the trophy, and nothing invents a second loot system.',
    ulTerms: ['Reward Pool'],
    mechanism: {
      kind: 'function',
      symbols: ['drawSeededReward', 'FIGHT_TROPHY_RECIPE', 'FIGHT_TROPHY_OUTCOME', 'fight_trophy'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts'],
    readSites: ['src/engine/rewardPool.ts', 'src/types/contentQuery.ts'],
  },
  {
    id: 'fight-victory-earns-gratitude-and-standing',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'Felling or driving off a beast earns the nearest settlement\x27s gratitude; beating a person, or being yielded to, earns standing with the loser\x27s faction or home — reputation with a party, never world renown.',
    ulTerms: ['Reputation'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['reputation_with', 'applyReputationWithDelta', 'fight_gratitude', 'fight_standing'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts'],
    readSites: ['src/engine/reputation.ts'],
  },
  {
    id: 'fight-ending-reaches-chronicle',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Every fight ends in one line of the world\x27s story: a notable ending (a beast felled, a person beaten, a mauling, a death) becomes a chronicle entry; a routine one reaches only the event log.',
    ulTerms: ['Narrative Event'],
    mechanism: {
      kind: 'function',
      symbols: ['fight_ended', 'FIGHT_CHRONICLE_LINES', 'FIGHT_EVENT_TIER_BY_FACE', 'phaseNarrative'],
      module: 'src/engine/fights/fightEnding.ts',
    },
    writeSites: ['src/engine/fights/fightEnding.ts'],
    readSites: ['src/engine/orchestrator.ts'],
  },
  // ── FB3 (THR-1539, plan §7) — the plan's Interface impact rows "encounter step →
  // quintessence queue" (extend with `fight_harm`) and "encounter step → conditions
  // applier" (extend with fight bands). No `verifiedLive`, for the FB2 rows' reason:
  // no shipped template carries a fight block until FB7; the evidence today is
  // `src/engine/fights/__tests__/fightHarm.test.ts`.
  {
    id: 'fight-harm-queues-quintessence',
    producerSystem: ENCOUNTERS,
    consumerSystem: QUINTESSENCE,
    intent:
      'An exchange that goes badly costs the fighter their quintessence, on the same ledger every other hurt settles on — and a ward turns it aside, while a spell\'s price is still paid.',
    ulTerms: ['Fight', 'Quintessence'],
    // Queued, never written: `phaseQuintessence` owns the write (THR-1261), and settles
    // `spell_price` outside `prevent_loss` so a ward covers harm only (THR-1530 §3).
    mechanism: {
      kind: 'function',
      symbols: ['queueFightHarm', 'computeFightErosion', 'pendingQuintessenceEvents'],
      module: 'src/engine/fights/fightHarm.ts',
    },
    writeSites: ['src/engine/fights/fightHarm.ts'],
    readSites: ['src/engine/phaseQuintessence.ts'],
  },
  {
    id: 'fight-band-conditions',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A fight leaves its mark as the ordinary conditions — inspired, shaken, terrified, wounded — so every ward, cure and reader that knows a condition knows a fight\'s wound.',
    ulTerms: ['Fight', 'Condition'],
    // Written through the one condition writer, `applyConditionToActor` (extracted from the
    // aftermath case so tag immunity and the `damaged` proxy behave identically on both
    // paths): a `has_trait` edge with a live `ticksRemaining` counter, which the decay
    // sweep counts down and the capability readers fold in.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['has_trait', 'ticksRemaining'],
      // THR-1542 moved the writer to its own module (re-exported from encounterAftermath).
      module: 'src/engine/effects/conditionApplier.ts',
    },
    writeSites: ['src/engine/effects/conditionApplier.ts'],
    readSites: ['src/engine/conditionDecay.ts'],
  },
  // ── FB5 (THR-1541, plan §9) — the plan's Interface impact row "fight → effect
  // events" (add). No `verifiedLive`, for the FB2 rows' reason: no shipped template
  // carries a fight block until FB7; the evidence today is
  // `src/engine/fights/__tests__/fightEvents.test.ts`.
  {
    id: 'fight-raises-effect-events',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Effects & Conditions',
    intent:
      'A fight is where gear and powers happen: a thorned hide bites whoever lands a blow on it, a blade grows keener with each exchange won, a trophy charm counts the kills, and a beast\'s roar at the start of a fight changes the first exchange.',
    ulTerms: ['Fight'],
    // One raise per moment (combat_started, each step's encounter_outcome with
    // `combat: true`, a landing clash's attacked + damaged, opponent_overcome,
    // combat_ended), each with the other side as the reactive's target.
    mechanism: {
      kind: 'function',
      symbols: ['raiseEffectEvent', 'raiseFightStarted', 'raiseFightStepOutcome', 'raiseFightClashLanded', 'raiseFightOvercome', 'raiseFightEnded'],
      module: 'src/engine/fights/fightEvents.ts',
    },
    writeSites: ['src/engine/fights/fightEvents.ts'],
    readSites: ['src/engine/effects/effectEventDispatch.ts', 'src/engine/effects/effectEvents.ts'],
  },
  // ── FB6 (THR-1542, plan §10) — the effect vocabulary reaches a fight: `resource_manipulate`
  // `'fight_clock'` at all three sites, and `inflict_condition`. No `verifiedLive`, for the
  // FB2 rows' reason: no shipped template carries a fight block until FB7, and no shipped
  // item or power carries the new vocabulary yet; the evidence today is
  // `src/engine/fights/__tests__/fightVocabulary.test.ts`.
  {
    id: 'effects-write-fight-clock',
    producerSystem: 'Effects & Conditions',
    consumerSystem: ENCOUNTERS,
    intent:
      "A charm can land the blow a fighter missed, a beast can knit its own wounds as it is struck, and a bleed wears a monster down between fights — every one of them on the same clock the fighter's blows fill, so a spell's blow can win the fight.",
    ulTerms: ['Fight Clock'],
    // The executor (reactive and spell nested effects, via `applyExecutionResult`), the
    // one-shot item path and the per-tick path all call the one clock writer. A mortal
    // opponent's write lands in the node mailbox, drained by the fight handler before its
    // clock-full check.
    mechanism: {
      kind: 'function',
      symbols: ['advanceFightClock', 'fight_clock'],
      module: 'src/engine/fights/fightClock.ts',
    },
    writeSites: ['src/engine/effects/effectEventDispatch.ts', 'src/engine/effects/effectEvents.ts', 'src/engine/effectTick.ts'],
    readSites: ['src/engine/fights/fightState.ts'],
  },
  // ─── The war reaches the chronicle (THR-1564) ────────────────────
  // The failure this row exists to make impossible: a player-facing surface built on
  // traces. The war lines were read back off the trace buffer, which is off unless the
  // debug panel is open, so in normal play the player never heard of a war. The row is
  // negative first — nothing player-facing reads a trace — with one named door,
  // `reportWar`, that every war writer reports through.
  {
    id: 'war-news-reaches-chronicle',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: NARRATIVE,
    intent:
      'The war reports itself (THR-1564). Each war writer — an army raised, broken apart or fraying, a battle joined, a siege laid, a battle or siege ended, a town changing hands — calls `reportWar` where the event happens, which judges visibility before the aftermath, builds one line with no numbers and pushes one `TickEvent` into `state.tickEvents`. `phaseNarrative` promotes the lines at the chronicle threshold into `chronicleEntries`, which the Chronicle panel renders. Nothing on this path reads a trace.',
    ulTerms: ['Narrative Event', 'Chronicle Entry'],
    mechanism: {
      kind: 'function',
      symbols: ['reportWar', 'captureBattleForNews', 'battleOutcomeSentence', 'WAR_NEWS_CHRONICLE_SIGNIFICANCE', 'phaseNarrative'],
      module: 'src/engine/armyNotifications.ts',
    },
    writeSites: [
      'src/engine/armySpawning.ts',
      'src/engine/armyAttrition.ts',
      'src/engine/battleResolution.ts',
      'src/engine/siegeResolution.ts',
      'src/engine/battleAftermath.ts',
    ],
    readSites: ['src/engine/orchestrator.ts'],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        'THR-1564. `warNews.test.ts` (21) drives the real writers — `spawnArmy`, `disbandArmy`, `phaseArmyAttrition`, `createBattleNode`, `createSiegeNode`, `resolveBattle`, `applyConquestOrVacuum` — with tracing DISABLED and asserts each kind writes its line in the same tick at the loudness table’s significance; a threaded mortal’s losing army whose commander dies in the aftermath still reports threaded (seed searched, not guessed); a siege that takes its town writes the territory line and no battle line; no line carries a digit; tracing on and off write identical lines. Headless, seed 42 medium, 150 ticks, tracing OFF: 80 war lines, 11 battle and siege endings in `chronicleEntries`, 0 digits — byte-identical to the same run with tracing ON. Before this change the tracing-off run wrote 0.',
    },
  },
  // ── FB7 (THR-1543, plan §11–12) — the world lends a fighter its advantages and spends
  // them through the writers the secrets phase already uses; a fight draws its own
  // mid-fight events. FB7 ships the first fight template (`fight.lair.confront`), but it
  // is spawn-only, so no `verifiedLive` until plan doc 3's lair trigger spawns fights in
  // live play; the evidence today is `src/engine/fights/__tests__/fightBlockFB7.test.ts`
  // and the 400-fight calibration (`npm run calibrate:fights`).
  {
    id: 'fight-spends-favour-and-secret',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Secrets & Favors',
    intent:
      'A mortal who is owed a favour can call it in when a fight comes, and one who knows the opponent\'s secret can throw it in their face when losing — the debt is paid and the secret is out, remembered on the same edges the rest of the world reads.',
    ulTerms: ['Fight Advantage'],
    // Read pure at fight start (`readFightAdvantages`, which the forecast also calls);
    // spent only by the handler: the favour through `redeemFavor` when `fightState` is
    // created, the secret through the reveal consequences after the clash it applied to.
    // Neither edge is removed (`redeemed` / `revealed`).
    mechanism: {
      kind: 'edge-prop',
      symbols: ['owes_favor', 'knows_secret_of', 'redeemFavor', 'applySecretRevelationConsequences'],
      module: 'src/engine/fights/fightAdvantages.ts',
    },
    writeSites: ['src/engine/fights/fightAdvantages.ts'],
    readSites: ['src/engine/leverageOps.ts', 'src/engine/phaseSecretsFavors.ts'],
  },
  {
    id: 'fight-complications-scoped',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'When an exchange goes badly, the fight draws from its own events — the footing gives, it roars, quarter is offered — and those events move the fight itself: its odds, its clock, a fighter\'s nerve.',
    ulTerms: ['Fight'],
    // `ComplicationContext.fight` scopes the pool (a fight step draws only
    // `requires.inFight`; an ordinary step never does); the handler reads the selected
    // complication's `fight_*` effects and applies each through the fight's own writer.
    mechanism: {
      kind: 'function',
      symbols: ['fightComplicationScope', 'inFight', 'fight_momentum', 'fight_clock', 'fight_offer_quarter', 'fight_condition'],
      module: 'src/engine/complicationSelection.ts',
    },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/fights/fightState.ts'],
  },
  // -- Resolved engagements -> the forecast-window gauge (THR-1578, THR-1575 S1) --
  // The decision phase stamps what a mortal knew at commit (proficiency on the
  // primary reach, the difficulty the steps demand, the planner's forecast); the
  // orchestrator's newly-resolved transition folds the outcome in before the prune.
  // The stamp lives on the runtime, never on `UnifiedAction`.
  {
    id: 'resolved-actions-feed-band-kpi',
    producerSystem: ENCOUNTERS,
    consumerSystem: DIAGNOSTICS,
    intent:
      'Whether mortals of every skill level win their own challenges about as often as each other, and whether the harder challenges go to the more skilled — measured, so the principle that success stays level while ambition grows cannot drift again unseen.',
    mechanism: {
      kind: 'function',
      symbols: ['stampEngagementCommit', 'recordEngagementResolution', 'recordBoardDecision', 'recordIdleDecision', 'computeEngagementKpiReport'],
      module: 'src/engine/kpi/engagementKpi.ts',
    },
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/orchestrator.ts'],
    readSites: ['src/engine/kpi/gameplayKpi.ts', 'scripts/gameplay-report.ts'],
    verifiedLive: {
      date: '2026-09-24',
      evidence:
        "THR-1578. Seeded worlds 42/99/7 x 120 ticks (`npm run gameplay-report`): 144-281 stamped engagements per seed folded into bands, 23-29 unstamped (band `unknown` - seeded, forced and legacy paths, deliberately outside the invariant). The first wiring keyed stamps on `action.id`, a field `UnifiedAction` does not have, so every stamp collided on `undefined` and half the resolutions read `unknown`; the heavy wiring test `src/engine/__tests__/engagementWindow.invariant.test.ts` (stamped > unknown on seed 42 x 30) caught it and passes on `actionId`. Arithmetic pinned by `src/engine/kpi/__tests__/engagementKpi.test.ts`.",
    },
  },
  // -- The forecast window gates free choice (THR-1581 carrying THR-1582, forecast window S4) --
  // Replaces `outgrowth-filters-easy-content` (never registered here; retired by
  // switch: `OUTGROWTH_FILTER_ENABLED = false`) — the too-easy side of the fit now
  // does what the filter did, without removing a candidate outright.
  {
    id: 'engagement-forecast-gates-choice',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A mortal takes on challenges it forecasts winning about half the time: the engagement forecast `F` (the planner\'s whole-encounter survival odds, or an undertaking\'s checkpoint advance probability) is read against a window (`ENGAGE_WINDOW_LOW`–`ENGAGE_WINDOW_HIGH`, shifted by courage and by consecutive failures) and scales every candidate\'s score by the resulting fit — in-window 1, too easy `ENGAGE_TOO_EASY_FIT`, below the window a ramp to `ENGAGE_REFUSE_BELOW` and 0 under it. A multiplier, never a replacement: desire, ambition and variety still decide which in-window challenge wins. THR-1740: a branching quest is exempt from the too-easy side only for a mortal threaded to the ascendant (`BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE`); above the window midpoint (`ENGAGE_VALUE_ODDS_PIVOT`) a free choice\'s value per tick is scaled by pivot / F, so the odds already inside expected utility do not outbid the window; and the commit stamp carries the window edges used, so the in-window gauge judges each mortal\'s own window.',
    ulTerms: ['Domain Capability', 'Encounter', 'Undertaking'],
    mechanism: {
      kind: 'function',
      symbols: ['computeEngagementFit', 'computeSetbackShift', 'questKeepsShippedScoring', 'computeOddsNeutralScale', 'isInOwnWindow'],
      module: 'src/engine/engagementWindow.ts',
    },
    writeSites: ['src/engine/engagementWindow.ts', 'src/engine/encounterScoring.ts', 'src/engine/phaseAgentDecision.ts'],
    readSites: ['src/engine/encounterScoring.ts', 'src/engine/decisionBoard.ts', 'src/engine/kpi/engagementKpi.ts'],
    verifiedLive: {
      date: '2026-10-06',
      evidence:
        'THR-1740: `encounterScoring.windowScope.test.ts` pins the quest scope (threaded keeps fit 1 and scale 1; unthreaded takes the too-easy fit and pivot/F; `all` restores today) and the odds-neutral scale; `engagementKpi.test.ts` pins own-window counting; `engagementWindow.invariant.test.ts` (seeds 42/99 × 120, heavy lane) now holds expert and master level success, experts out-attempting journeymen, and own-window share ≥ 0.50. Earlier — THR-1581. `engagementWindow.test.ts` pins the zone edges, the personality and setback shifts and the too-easy exemption; `decisionBoard.test.ts` pins that between two in-window candidates the higher desire wins and that an in-window candidate beats a wanted too-easy one; the additive-term pins in `encounterScoring`, `appointments`, `intelligenceConsumption`, `locationTraitBonus`, `mark-reveal-liveness` and the relocation test now assert `term × engagementFit`, which fails if the fit stops reaching `finalScore`. On real seeded worlds (`engagementWindow.invariant.test.ts`, seeds 42/99 × 120 ticks, heavy lane) the novice band succeeds within the level band; `getEngagementVerdicts` and the `engagement_decision` trace expose F, fit and zone per candidate.',
    },
  },
  // ── Hunts H2 (THR-1560, plan 2026-09-23-hunts § Interface impact) — the rows "hunt
  // payoff → appointment → fight (target inherited on the kept branch only)", "grievance
  // (pursues naming a monster) → hunt reason" and "hunt completion → grievance
  // satisfaction (deferred)". No `verifiedLive`: the evidence is
  // src/engine/monsters/__tests__/hunts.test.ts plus the census recorded in
  // Docs/status/2026-09-25-thr-1560.md.
  {
    id: 'hunt-payoff-plants-confront',
    producerSystem: AMBITIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A finished hunt is a promise to be at the beast\'s den: the appointment it plants is judged at the lair, and its kept branch is the fight against that very beast — the missed one tells the hunter the trail went cold wherever they stand. Without it a hunt would end in nothing, or the confront would fire wherever the hunter happened to be.',
    ulTerms: ['Undertaking', 'Appointment', 'Fight'],
    mechanism: {
      kind: 'function',
      symbols: ['inheritSiteAsTarget', 'requirePlace', 'pricedByHex', 'maybePlantAppointmentPayoff', 'liveHuntFavourAt'],
      module: 'src/engine/monsters/hunts.ts',
    },
    writeSites: ['src/engine/strategicActionLifecycle.ts', 'src/engine/appointments.ts'],
    readSites: ['src/engine/encounterSeeding.ts', 'src/engine/monsters/lairArrivalTrigger.ts', 'src/engine/encounterFilterPipeline.ts', 'src/engine/unifiedCandidates.ts'],
  },
  {
    id: 'grievance-opens-hunt-door',
    producerSystem: AMBITIONS,
    consumerSystem: AMBITIONS,
    intent:
      'A mortal hunts a beast only for a reason the world gave them — a scar it left, a grievance whose culprit it is, or its den near home — and the board records which, so every hunt can say why it formed.',
    ulTerms: ['Grievance', 'Undertaking'],
    mechanism: {
      kind: 'function',
      symbols: ['huntReason', 'gateExemption', 'culpritAgentId'],
      module: 'src/engine/monsters/hunts.ts',
    },
    writeSites: ['src/engine/grievance/grievanceLifecycle.ts', 'src/engine/fights/fightEnding.ts'],
    readSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingMotive.ts'],
  },
  // ── A want has an end (THR-2283, slice 1 of THR-2281) ───────────────
  {
    id: 'want-ending-reaches-sheet-and-chronicle',
    producerSystem: AMBITIONS,
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'A want born of a world event closes by one named Ending, and the sheet\'s Story row, the arc strip and the chronicle line all say the same thing about how — a vow kept, a vow outlived, a vow gone cold — because all three read the one ending row the closing wrote.',
    ulTerms: ['Ambition', 'Grievance'],
    mechanism: {
      kind: 'function',
      symbols: ['closeWant', 'evaluateWantEndings', 'endedBy', 'describeWantEnding', 'WANT_ENDINGS'],
      module: 'src/engine/wantEndings.ts',
    },
    writeSites: [
      'src/engine/ambitionTick.ts',
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/grievance/grievanceLifecycle.ts',
    ],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/agentArc.ts',
      'src/engine/views/subjects/personRows.ts',
    ],
  },
  {
    id: 'harm-on-culprit-answers-grievance',
    producerSystem: AMBITIONS,
    consumerSystem: AMBITIONS,
    intent:
      'A vendetta is kept only by the holder\'s own harm on the culprit, weighing as much as the wrong; harm on a bystander answers nothing and no longer suppresses that bystander\'s own Grievance, and a culprit dead by another\'s hand ends the vow unkept.',
    ulTerms: ['Grievance', 'Undertaking'],
    mechanism: {
      kind: 'function',
      symbols: ['grievance_culprit_struck', 'readCulpritStruck', 'deedsAgainstCulprit', 'GRIEVANCE_ANSWER_RATIO', 'answersGrievance'],
      module: 'src/engine/graphConditions.ts',
    },
    writeSites: [
      'src/engine/grievance/undertakingOutcomeNode.ts',
      'src/engine/strategicActionLifecycle.ts',
    ],
    readSites: ['src/engine/wantEndings.ts'],
  },
  // ── A want has an aim (THR-2291, slice 1 of THR-2280) ────────────────
  {
    id: 'want-aim-steers-scene-choice',
    producerSystem: AMBITIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A fresh want born of a world event leans its holder toward scenes with the person it names, in proportion to its heat and to how well the scene suits the want, and the board\'s culprit-first rule for works reads that same person, so the scene pull and the works can never name different people.',
    ulTerms: ['Ambition', 'Grievance'],
    mechanism: {
      kind: 'function',
      symbols: ['readWantAim', 'readWantAimForTemplate', 'applyWantAimPull', 'aimPull', 'WANT_AIMS', 'aimedPerson'],
      module: 'src/engine/wantAim.ts',
    },
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/encounterFilterPipeline.ts'],
    readSites: ['src/engine/decisionBoard.ts', 'src/engine/encounterScoring.ts'],
  },
  {
    id: 'want-aim-sets-holder-moving',
    producerSystem: AMBITIONS,
    consumerSystem: 'Movement & Colocation',
    intent:
      'A holder whose fresh want names a person out of reach may set out after them, the journey competing with the best scene on offer the way a promise\'s journey does; it defers to a work in the want\'s name, to a promise and to the player\'s steer, a prudent mortal prices a dangerous destination down, and a holder on the road follows a person who moves on.',
    ulTerms: ['Ambition', 'Grievance'],
    mechanism: {
      kind: 'function',
      symbols: ['scoreAimJourney', 'planAimJourney', 'aimSetOutBlockedBy', 'aimJourney', 'want_aim_set_out'],
      module: 'src/engine/wantAim.ts',
    },
    writeSites: ['src/engine/phaseAgentDecision.ts'],
    readSites: ['src/engine/phaseMovement.ts', 'src/engine/movementCandidates.ts'],
  },
  {
    id: 'want-aim-reaches-sheet-and-receipt',
    producerSystem: AMBITIONS,
    consumerSystem: NARRATIVE,
    intent:
      'The sheet says what a holder is doing about a fresh want (far from them, on the road after them, keeping close to them), the "why they chose this" receipt says when the want put them in a scene, and a set-out is one News row — three or more after the same person on one tick share one, counted only among mortals the player can see.',
    ulTerms: ['Ambition'],
    mechanism: {
      kind: 'function',
      symbols: ['wantAimSheetLine', 'aimLine', 'buildAimSetOutEvent', 'groupWantAimSetOuts', 'WANT_AIM_RECEIPT_CLAUSES'],
      module: 'src/engine/wantAim.ts',
    },
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/foreshadowing/motiveReceipt.ts'],
    readSites: [
      'src/engine/agentDetail.ts',
      'src/engine/views/subjects/personRows.ts',
      'src/engine/foreshadowing/composeReceipt.ts',
      'src/components/Game/hooks/useNotifications.ts',
    ],
  },
  {
    id: 'hunt-completion-defers-grievance',
    producerSystem: AMBITIONS,
    consumerSystem: AMBITIONS,
    intent:
      'Finishing a hunt harms nobody yet, so it writes no outcome and closes no grievance; a grievance against a beast closes only when the beast dies — never because the hunt, or any other project, finished — so a hunter whose fight breaks off can go back.',
    ulTerms: ['Grievance'],
    mechanism: {
      kind: 'function',
      symbols: ['deferredPayoff', 'payoffDeferred', 'grievanceClosesOnCompletion'],
      module: 'src/engine/grievance/grievanceLifecycle.ts',
    },
    writeSites: ['src/data/undertaking-cells.ts'],
    readSites: ['src/engine/strategicActionLifecycle.ts'],
  },

  // ── Encounters & Dilemmas: the shortlist (THR-1633 S1; LIVE 2026-09-28) ───
  // Audit-on-touch: the first row for the cap stage. The cut it guards against is
  // positional — the free-slot fill walked a list in cache insertion order from
  // index 0, so registration order, not scoring, decided which writing was looked at.
  {
    id: 'shortlist-reaches-every-template',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Every template that survives the filters has a fair chance at a shortlist slot, so what a mortal considers is decided by scoring, not by the order the cache happened to register it in. What the mortal can start on its own hex is offered first, so a fair fill does not strand it away from the work where it stands.',
    ulTerms: ['Encounter'],
    mechanism: {
      kind: 'function',
      symbols: ['capWithDiversity', 'runFilterPipeline', 'CAP_FILL_ROTATE', 'CAP_FILL_LOCAL_SLOTS', 'capCutTemplates'],
      module: 'src/engine/encounterFilterPipeline.ts',
    },
    writeSites: ['src/engine/encounterFilterPipeline.ts'],
    readSites: ['src/engine/phaseAgentDecision.ts'],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'Docs/audits/2026-09-25-living-world-data/readers/reach.ts 42,99 200 (medium), old fill → rotation with CAP_FILL_LOCAL_SLOTS 30, same tree (main @ 1ad1b776): cap-first-gate templates 75 · 63 → 16 · 15, drawable templates fired 127 → 164, total firings 1,552 → 1,855, top-10 share 0.269 → 0.236. Rotation alone gave 12 · 4 / 117 / 676 / 0.284: it spent the free slots on other hexes, so start_local decisions fell 549 → 225 on seed 42. readers/attended.ts 42,99 150: The First\'s longest gap between encounters 25 · 30 (ceiling 30). Pinned by the capWithDiversity fair-fill and own-hex tests in encounterFilterPipeline.test.ts.',
    },
  },
  // -- Encounters -> Movement: a journey keeps its goal (THR-1639) --------------
  // The failure this row exists to make impossible: a mortal chose an encounter in
  // another town, set out, and lost it — at the first re-check (no pull recorded, so
  // any entry elsewhere beat zero), on a reroute (the target was dropped), or on
  // arrival (the shortlist cap cut it and the board re-decided without it).
  {
    id: 'journey-keeps-encounter-target',
    producerSystem: ENCOUNTERS,
    consumerSystem: 'Movement & Colocation',
    intent:
      'A mortal who sets out for an encounter keeps it as the goal of the trip: the journey records the pull that chose it, a reroute has to beat that pull and carries its own target, and on arrival the encounter it came for is still on the board. The goal is the encounter *here* (THR-1674): a copy of the template in another town never carries the commitment.',
    ulTerms: ['Encounter'],
    // `movementState` is the carrier. `targetEncounterId` + `motivationPull` are
    // written at queue time and on both reroutes; `journeyGoal` is the per-decision
    // flag that claims the cap-stage reserve on arrival.
    mechanism: {
      kind: 'node-prop',
      symbols: ['targetEncounterId', 'motivationPull', 'journeyGoal', 'JOURNEY_GOAL_CAP_RESERVE', 'ARRIVAL_GOAL_COMMITMENT_MULTIPLIER'],
    },
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/phaseMovement.ts'],
    // THR-1668: the arrival commitment is read by the unified board (`arrivalGoal`),
    // which is where the live decision is made.
    readSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/encounterFilterPipeline.ts', 'src/engine/decisionBoard.ts'],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        'THR-1674: arrival decisions (all mortals, attended medium world, 150 ticks) that re-picked the goal template at a different hex than the trip was for — 3 in 23 seeds on main (seeds 1, 14, 19; each logged journeyGoal: kept), 0 after the commitment was scoped to the copy here (seeds 1, 14, 19, 42, 99, 11, 7, 123); first-encounter-gate unchanged on 42/99/11/7/123 (gaps 24/14/16/28/23). THR-1668, readers/journeys.ts (medium, 200 ticks): arrivals that start their goal within 2 ticks, main → this change, seed 42 19.6% → 79.2%, seed 99 21.4% → 78.6%; pinned by arrivalCommitmentBoard.test.ts (heavy lane) and the decisionBoard arrivalGoal tests. THR-1639: scripts/first-encounter-gate.ts on the attended world (medium, 150 ticks) — The First\'s longest gap between encounters, main → this change: seed 42 50 → 25, seed 99 44 → 21, seed 11 18 → 19; first encounter t18 · t9 · t19, all ≤ 30. Before the fix the three losses were each measured: the unset pull lost every journey at its first re-check; recording the candidate finalScore instead (the plan\'s first draft) left seed 11 ping-ponging between two towns for its last 77 ticks, because the reroute scan scores alternatives by questPriority (1–9) and finalScore sits ~10× lower, so the pull is recorded on the questPriority axis; and on seed 42 the 40-slot cap cut the arrival goal on 14 of 41 arrivals in 60 ticks. Pinned by journeyKeepsGoal.test.ts (heavy lane, seed 42) and the capWithDiversity journey-goal tests.',
    },
  },
  // -- Culture & Spheres -> the encounter opening (THR-1635) ------------------
  // The failure these rows exist to make impossible: cultures and sphere affinities are
  // generated for every world and the prose an encounter opens with read neither, so a
  // scene in a town of open witnesses read the same as one in a town of sworn silence.
  // Both rows are keyed on the scene's TOWN (Location tier), never the actor's own
  // culture — a stranger reads the town's custom; `{culture}` is the actor's.
  {
    id: 'culture-custom-reaches-encounter-opening',
    producerSystem: CULTURE,
    consumerSystem: ENCOUNTERS,
    intent:
      "An encounter opening in a town states one custom of the people who hold it — keyed by their culture's foundation and the encounter's reach — and two same-foundation cultures in one world read different customs. Since THR-1632 the producer includes fringe links: a settlement outside every heartland that takes the nearest culture (current layer, half strength) reads that culture's custom too. Since THR-1839 a settlement founded during play takes its fringe the same way, in the tick (`assignFringeCultureToFoundedPlaces`), so a hamlet founded at tick 200 reads its people's custom too. Since THR-1849 one founded inside a living province takes that culture as a heartland (current + historical, full strength) via the hex's worldgen `provinceCultureId` stamp; outside every province, as a fringe.",
    ulTerms: ['Culture', 'Location', 'Fringe'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['customVariant', 'stampCultureCustomVariants', 'readCultureCustomVariant', 'resolveOpeningColoration'],
      module: 'src/engine/openingColoration.ts',
    },
    writeSites: ['src/engine/cultureGenerator.ts', 'src/engine/worldSeed.ts', 'src/engine/orchestrator.ts'],
    readSites: [
      'src/engine/openingColoration.ts',
      'src/engine/fragmentResolution.ts',
      'src/engine/proseEnrichment.ts',
    ],
    verifiedLive: {
      date: '2026-09-27',
      evidence:
        "THR-1635 slice 1. Asserted on GENERATED medium worlds, never a fixture (`src/data/__tests__/openingColoration-corpus.test.ts`): on seeds 42 and 99 step 0 of all 528 guarded templates renders through `enrichProse` at a culture-bearing town with no raw token, and 525 of them carry a culture line (all eight reaches since THR-1638 slice 2; slice 1's iron/stone/eye gave 248); the census matches the plan's re-measure (40 / 60 culture-bearing Locations) within ±10% and no two living same-foundation cultures share a stamp. The corpus guard proves every eligible template carries exactly one `{frag:place_fact}` (798 entries, 528 ids). Unit tests (`src/engine/__tests__/openingColoration.test.ts`) cover every reason code, culture-first precedence, the stamp ordinal with two same-foundation cultures, and the pre-stamp read-time fallback. Headless: a 30-tick seed-42 CLI run emits `opening_coloration_bound` traces including `culture.light.eye`.",
    },
  },
  // -- World scenario -> faith at game start (THR-1632) -------------------------
  // A Temple congregation carries the sphere its culture venerated at worldgen. The
  // write's reader is the faction page line "Venerates Light." (S2, THR-1659).
  {
    id: 'congregation-sphere-reaches-faction-page',
    producerSystem: FACTIONS,
    consumerSystem: FACTIONS,
    intent:
      "Each culture's Temple congregation venerates its people's sphere, and its faction page says so in one line (\"Venerates Light.\") — the sphere a faith was founded on is something the player can read, not a hidden number.",
    ulTerms: ['Congregation', 'Sphere', 'Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['veneratedSphere', 'formatCongregationSphereLine'],
      module: 'src/data/world-scenario.ts',
    },
    writeSites: ['src/engine/worldSeed.ts'],
    readSites: ['src/engine/views/subjects/factionRows.ts'],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        "THR-1659 (S2). Browser, 1920×1080, `?view=game&seeded&size=medium&nofog`: `getWorldScenario().congregations` lists three congregations (spirit / darkness / entropy); `openRef('faction', 'faction_def_temple_of_spheres_0', 'sheet')` renders `[data-testid=faction-venerates-line]` = \"Venerates Spirit.\" under the kind chip. A labelled town guild's chip reads `guild` (capitalised by CSS), with no venerates line. Unit tests: `src/components/Game/__tests__/FaithAndFringe.thr1659.test.tsx`.",
    },
  },
  // -- World scenario -> the pilgrimage pool (THR-1632) ------------------------
  // `sacred_route`'s only writer was a legacy strategic template never offered under
  // the cells undertaking model, so its live reader had nothing to read. Worldgen now
  // seeds one route per congregation to its seat.
  {
    id: 'seeded-pilgrim-route-pools-pilgrimage',
    producerSystem: WORLDGEN,
    consumerSystem: ENCOUNTERS,
    intent:
      "Every culture's capital is a pilgrim's destination from the first tick: its congregation consecrated a route there at worldgen, so the pilgrimage encounter can happen at a capital — a town that could never host it by subtype.",
    ulTerms: ['Congregation', 'Location', 'Encounter'],
    mechanism: {
      kind: 'edge',
      symbols: ['sacred_route', 'sacredRouteDestinationTemplates'],
      module: 'src/engine/encounterCache.ts',
    },
    // THR-1660 extends the producer set: the `create × pilgrim_way` undertaking writes the
    // same edge mid-game (its own row, `consecrated-pilgrim-way-pools-pilgrimage`). The
    // reader and this row's proof are unchanged.
    writeSites: ['src/engine/worldSeed.ts'],
    readSites: ['src/engine/encounterCache.ts'],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        "THR-1632 S1. On GENERATED worlds, never a fixture: `src/engine/__tests__/worldScenario.test.ts` builds a small seed-42 world, asserts one `sacred_route` per congregation to its seat capital, then builds a full `EncounterCacheManager` over the graph and finds `encounter.pilgrimage_trial` pooled at every seat. The census reader (`Docs/audits/2026-09-25-living-world-data/readers/faith.ts`) reports on medium seeds 42 and 99: 3 routes each, 3 of 3 capitals pooling the pilgrimage (0 of 3 with the block at its all-\"today\" setting).",
    },
  },
  {
    id: 'consecrated-pilgrim-way-pools-pilgrimage',
    producerSystem: AMBITIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      "A faith-spreading mortal who finishes consecrating a pilgrim way makes that town a pilgrim's destination: the way runs from the congregation of the town's own culture, and the pilgrimage encounter can happen there from the same tick.",
    ulTerms: ['Route', 'Congregation', 'Undertaking', 'Encounter'],
    mechanism: {
      kind: 'edge',
      symbols: ['sacred_route', 'consecratePilgrimWay', 'createRelationEdge', 'sacredRouteDestinationTemplates'],
      module: 'src/data/undertaking-objects.ts',
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/strategicGraphOps.ts'],
    readSites: ['src/engine/encounterCache.ts'],
    verifiedLive: {
      date: '2026-10-03',
      evidence:
        "THR-1660. `src/engine/__tests__/pilgrimWay.test.ts` takes the board's own `cell.create.pilgrim_way` candidate for a non-member zealot, completes it through `executeStrategicAction`, and asserts one `sacred_route` congregation → town with `origin: 'undertaking'` and the `projectId`, the town in `poolInvalidatedLocationIds`, and `encounter.pilgrimage_trial` pooled there by a full `EncounterCacheManager` build (absent before). Refusals `already_a_pilgrim_destination` / `no_congregation_here` are asserted on the board and at completion.",
    },
  },
  {
    id: 'pilgrim-way-reaches-location-and-faction-sheets',
    producerSystem: WORLDGEN,
    consumerSystem: NARRATIVE,
    intent:
      "Every pilgrim way, seeded or consecrated, reaches the player: a town's Location sheet names the congregations whose pilgrims come there, and a congregation's Faction sheet names the towns its ways lead to — each name an image and a link.",
    ulTerms: ['Route', 'Congregation', 'Location'],
    mechanism: {
      kind: 'edge',
      symbols: ['sacred_route', 'selectPilgrimWays', 'PilgrimWayLine'],
      module: 'src/engine/pilgrimWays.ts',
    },
    writeSites: ['src/engine/worldSeed.ts', 'src/data/undertaking-objects.ts'],
    // THR-1992: the place page's pilgrim_way row and the faction page's pilgrim_ways row.
    readSites: ['src/debug-bridge.ts', 'src/engine/views/subjects/placeRows.ts', 'src/engine/views/subjects/factionRows.ts'],
    verifiedLive: {
      date: '2026-10-03',
      evidence:
        "THR-1660. `src/components/Game/__tests__/PilgrimWayLine.test.tsx` renders both sheets over a graph with a seeded and a consecrated way and asserts the lines' words, links and the absence of any line on a town no way reaches; browser-verified on the seeded medium world via `window.__DEBUG.getPilgrimWays()` and the opened sheets.",
    },
  },
  {
    id: 'place-sphere-reaches-encounter-opening',
    producerSystem: QUINTESSENCE,
    consumerSystem: ENCOUNTERS,
    intent:
      "Where no culture holds a place but one sphere clearly dominates it, the encounter opening states what that power does to this kind of trouble — never naming the sphere as game jargon.",
    ulTerms: ['Sphere', 'Location'],
    mechanism: {
      kind: 'node-prop',
      // Producer: worldgen seeds each location's `sphereAffinity`; consumers: the
      // coloration gatherer reads it and the resolver keys its sphere table on it.
      symbols: ['seedLocationSphereAffinity', 'getNodeSphereAffinity', 'sphereShareOf', 'SPHERE_FACTS'],
      module: 'src/engine/openingColoration.ts',
    },
    writeSites: ['src/engine/sphereAffinity.ts'],
    readSites: ['src/engine/openingColoration.ts', 'src/engine/fragmentResolution.ts'],
    verifiedLive: {
      date: '2026-09-27',
      evidence:
        "THR-1635 slice 1. Same generated-world leak guard: at a strong-sphere place with no culture (dominant share ≥ `SPHERE_FACT_MIN_SHARE` 0.55), 525 of 528 guarded templates render a sphere line on each of seeds 42 and 99 (248 before THR-1638 authored the other reaches), with no raw token; the census counts strong-sphere Locations within ±10% of the re-measure (35 / 24), and a per-Location × per-reach sweep finds no `culture_cell_unauthored` or `sphere_cell_unauthored` read on either seed (THR-1638). `colorationLineProblems` — also printed on `check:encounter --all`'s warn channel since THR-1638 — holds every line to one sentence of ≤ 28 words, the {actor}/{demonym}/{place} token set, and the sphere-jargon ban. Headless: the 30-tick seed-42 CLI run emits `sphere.life.iron` / `sphere.life.stone` resolutions.",
    },
  },
  // -- Spheres & Quintessence -> War (THR-1768) ---------------------------------
  // A faction's sphere scores were never derived: its own bag stayed all-zero (only
  // monster factions are born non-zero), so a victor's sack pressed `chaos` — the
  // first sphere in the reduce — for every mortal faction. The derived aggregate is
  // the rounded mean of its individual members, read as own + aggregate.
  {
    id: 'faction-sphere-aggregate-reaches-battle-aftermath',
    producerSystem: QUINTESSENCE,
    consumerSystem: 'War, Armies & Battles',
    intent:
      "A faction's sphere character is what its people carry, so a sacked town is pressed toward the sphere the victors live by — and a faction with no sphere at all presses nothing.",
    ulTerms: ['Sphere', 'Faction'],
    mechanism: {
      kind: 'node-prop',
      // Producer: phaseSphereAggregation writes `sphereAggregate` on each faction node;
      // consumer: battleAftermath's sphere-pressure builder reads own + aggregate.
      symbols: ['computeFactionSphereAggregates', 'getFactionSphereScores', 'FactionSphereAggregate'],
      module: 'src/engine/sphereAffinity.ts',
    },
    writeSites: ['src/engine/phaseSphereAggregation.ts'],
    readSites: ['src/engine/battleAftermath.ts', 'src/debug-bridge.ts'],
    verifiedLive: {
      date: '2026-10-08',
      evidence:
        "THR-1768. `src/engine/__tests__/sphereSeeding.test.ts`: the aggregate is the rounded mean of individual members (4, 2 → 3) and moves when one member's score moves (→ 5), with no write when nothing changed; `getFactionSphereScores` sums own + aggregate and reads all zeros for a faction with neither, which makes the aftermath press nothing instead of `chaos`. On generated medium worlds (seeds 42 and 99) every faction carries a `sphereAggregate` after 6 ticks. Headless seed-42 240-tick re-read: 83 factions, 17 of them non-zero under the chaos/energy god (11 positive, 6 negative), up from 0 of 52.",
    },
  },
  // -- World Generation -> the world's past (THR-1631 S1) ---------------------
  // Audit-on-touch for worldgen's past pass. What these rows make impossible: worldgen
  // placed dead empires and ~100 of their ruins and said nothing about them, and the
  // one reader of descent (`clueLifecycle`) had no writer. The past is graph only —
  // events, retained dead, existing edges, two properties — never `chronicleEntries`.
  {
    id: 'world-past-reaches-the-chronicle',
    producerSystem: WORLDGEN,
    consumerSystem: NARRATIVE,
    intent:
      'The past worldgen derives from what it placed — an elder war, founding ages, wars in living memory, the dead — is readable back through one pure selector, `readWorldPast` (fog-gated for the player as `readWorldPastForPlayer`), which the "Before you woke" chronicle section, the place line on a settlement or ruin page and the line on the sheet of someone long dead read through `worldPastWords` (THR-1656), and never through `chronicleEntries`, which cycle end empties.',
    ulTerms: ['Location', 'Realm'],
    mechanism: {
      kind: 'function',
      symbols: ['seedWorldPast', 'readWorldPast', 'readWorldPastForPlayer', 'getPlacePast'],
      module: 'src/engine/worldPast.ts',
    },
    writeSites: ['src/engine/worldPast.ts', 'src/engine/gameInit.ts'],
    readSites: [
      'src/debug-bridge.ts',
      'src/engine/worldPastWords.ts',
      'src/components/Game/GameView.tsx',
      'src/engine/proseEnrichment.ts',
    ],
  },
  {
    id: 'world-past-descent-feeds-clue-scoring',
    producerSystem: WORLDGEN,
    consumerSystem: RUINS,
    intent:
      "About a quarter of the mortals living on a dead empire's old land descend from it (`backstoryStrata` + `originCultureId`), and a ruin's clue prefers a descendant of the people who built it.",
    ulTerms: ['Location'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['backstoryStrata', 'WorldPastDescentStratum'],
      module: 'src/engine/worldPast.ts',
    },
    writeSites: ['src/engine/worldPast.ts'],
    readSites: ['src/engine/ruins/clueLifecycle.ts'],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1631 S1. The reader existed with no writer (an inline cast at `clueLifecycle.ts:120`, now typed `WorldPastDescentStratum`). On generated medium worlds the pass writes descent on 120 / 480 living mortals (seed 42) and 136 / 624 (seed 99), 25–26% of those on old land (`readers/past.ts`). `worldPast.test.ts` deletes the sibling `originCultureId` from a descended mortal on a generated small world and still reads `cultureBackstoryTieBonus > 0` from `selectClueRecipient` for the stratum\'s culture, and 0 for another.',
    },
  },
  // -- Ruins -> Undertakings: a lead is a reason to look (THR-1663, seeded things stay alive S2)
  // What these rows make impossible: 72 leads in 300 ticks, every one `vague`, 0 surveys of
  // a ruin, because a held lead was read by nothing that decides where a mortal goes, and
  // a survey of a ruin already clued was refused rather than sharpening the lead.
  {
    id: 'held-lead-draws-a-survey',
    producerSystem: RUINS,
    consumerSystem: AMBITIONS,
    intent:
      "A deciding mortal holding a live lead on a ruin is offered a survey of that ruin ahead of the proximity cap — even under an ambition that does not list the survey — and that survey pulls harder on the board; the survey then sharpens the lead it came from instead of refusing it. Since THR-1686 the board does not judge that survey by the forecast window — it is instant and has no dice — so it takes advance probability 1, fit 1 and zone 'certain' (`CLUE_LEAD_SURVEY_SKIPS_WINDOW`).",
    ulTerms: ['Undertaking', 'Location'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['knows_clue_of', 'heldLeadRuinIds', 'sharpenClue', 'leadPull'],
      module: 'src/engine/strategicActionCandidates.ts',
    },
    writeSites: [
      'src/engine/ruins/clueLifecycle.ts',
      'src/engine/strategicGraphOps.ts',
      'src/data/undertaking-objects.ts',
    ],
    readSites: [
      'src/engine/strategicActionCandidates.ts',
      'src/engine/decisionBoard.ts',
      'src/engine/ruins/delveVariant.ts',
    ],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        "THR-1663. `readers/upkeep.ts` 42,99 300 ticks, medium, unattended: surveys of a ruin 0 · 1 before, 6 · 3 after; `ruins.clue_sharpened` survey vague→narrowed 2 · 1 (before: every lead `vague` on seed 42). `leadReasonToLook.test.ts` asserts the far ruin is cut by the cap without a lead and surveyed with `leadPull` with one, the lead pass for a decider and not an ambient mortal, and the survey reader sharpening in place (one edge, `narrowed`, no `clue_already_held`). Delve admission now scans from `located`-lead holders; `delveAdmissionEquivalence.test.ts` pins seven dense seeded worlds' admissions, queues and spent leads to snapshots recorded on the old every-actor × every-location scan.",
    },
  },
  // -- Ruins -> Undertakings: the visit sets the lead (THR-1664, seeded things stay alive S3)
  // What these rows make impossible: a survey is instant and always `success`, so no lead
  // could ever reach `located` and no delve could ever be admitted from the climb.
  {
    id: 'survey-arranges-a-ruin-visit',
    producerSystem: RUINS,
    consumerSystem: AMBITIONS,
    intent:
      "A survey that leaves its surveyor holding a `narrowed` lead on a ruin or a wonder arranges a visit there — one pending per holder per ruin — the pending visit spares the lead from decay, and the visit's outcome sets the lead: success `located`, at cost `narrowed`, failure or a missed visit cold.",
    ulTerms: ['Undertaking', 'Location'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['knows_clue_of', 'pendingVisitDueTick', 'pendingVisitSeedId', 'claimLeadVisit', 'releaseLeadVisit', 'resolveVisitLead', 'sharpen_clue'],
      module: 'src/engine/ruins/leadVisit.ts',
    },
    writeSites: [
      'src/engine/strategicActionLifecycle.ts',
      'src/engine/ruins/leadVisit.ts',
      'src/engine/encounterAftermath.ts',
    ],
    readSites: [
      'src/engine/ruins/clueLifecycle.ts',
      'src/engine/ruins/delveVariant.ts',
    ],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        "THR-1664. `leadVisit.test.ts` (11 tests) asserts the visit planted on a narrowed lead at a ruin and refused on a town, a vague lead, a located lead and no lead; one pending visit per holder per ruin (a repeat survey plants nothing and traces `lead_visit_visit_pending`); decay spared while pending and resumed once cleared; and the outcome table. Live on `readers/upkeep.ts` seed 4 / medium / 300 ticks: 1 visit arranged, the repeat survey refused, the visit missed (`absent`) and `ruins.lead.cold` turned the lead cold (`missed_visit: narrowed → cold`). Seeds 42 and 99 surveyed no ruin in 300 ticks on current main, so no visit was arranged there — the starving rung is upstream (THR-1663's survey supply). THR-1696 (2026-10-03): the stamp also carries the visit's seed id and is released when the planter refuses (`over_max`, `place_unresolved`); `sharpen_clue` resolves the lead stamped with the action's `spawnedFromSeedId`, and a lapsed stamp never wins the fallback pick. `leadVisit.test.ts` (18 tests) pins the over_max refusal, the two-ruin missed visit, a re-stamped seed never taking another visit's lead, and the expired-stamp pick.",
    },
  },
  {
    id: 'seeded-dead-stay-dead',
    producerSystem: WORLDGEN,
    consumerSystem: AMBITIONS,
    intent:
      'The dead worldgen seeds — founders, fallen commanders, wonder finders — lie where they rest in the run-time `retain` death shape, and no living-actor sweep treats them as a decider, a resident, an encounter participant or a seed target.',
    ulTerms: ['Location'],
    mechanism: {
      kind: 'node-prop',
      // What crosses the boundary is the death flag itself: the readers check `deceased`,
      // the same field the run-time dead carry, never the seeded-only `pastOrigin`.
      symbols: ['deceased'],
      module: 'src/engine/worldPast.ts',
    },
    writeSites: ['src/engine/worldPast.ts'],
    readSites: [
      'src/engine/graphQueries.ts',
      'src/engine/hexActorIndex.ts',
      'src/engine/phases/routeEvents.ts',
      'src/engine/hexZoom.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1631 S1. The first 200-tick census on seed 99 found a seeded founder drawn as the actor of `mct.quest.settle_dispute` and `cg.quest.investigate_disturbance` from tick 27 (`routeEvents.pickTargetAgent` walked `located_at` without a death check). That reader was fixed, not the dead, and so were the three location readers that counted the dead as residents: `graphQueries.getAgentsAtLocation` (birth density, rumour hearers, mentorship and strategic pools), `hexZoom.getAgentsAtLocation` and `buildHexActorIndex`. The run-time dead had the same leak. After the fix, `readers/past.ts` over 200 ticks on seeds 42 and 99 (medium) found 0 seeded dead alive, deciding or acting. The heavy test `worldPast-generatedWorld.test.ts` repeats the check every tick for 200 ticks on a small world, including resident counts and the hex actor index.',
    },
  },
  {
    id: 'world-past-mints-ambitions',
    producerSystem: WORLDGEN,
    consumerSystem: AMBITIONS,
    intent:
      "The past gives the living reasons (THR-1657, S3): a fallen commander's kin — the losing Realm's highest-standing protagonist with a free slot, tied `kin` both ways — inherits a `seek_revenge` grievance against the winning Realm's current leader through `resolveGrievanceDisposition`'s succession, and the protagonist nearest a wonder with a finder comes to chase it. Deciders only, no spotlight pull, so the t0 decider headcount is unchanged; every source that mints nothing is named with its reason in `world_past_seeded.ambitions`.",
    ulTerms: ['Realm', 'Location'],
    mechanism: {
      kind: 'function',
      symbols: ['mintPastAmbitions', 'assignAmbitionToActor', 'resolveGrievanceDisposition'],
      module: 'src/engine/worldPastAmbitions.ts',
    },
    writeSites: ['src/engine/worldPastAmbitions.ts', 'src/engine/worldPast.ts', 'src/engine/gameInit.ts'],
    readSites: [
      'src/engine/ambitionTick.ts',
      'src/engine/grievance/grievanceLifecycle.ts',
      'src/engine/phaseAgentDecision.ts',
      'src/engine/undertakingMotive.ts',
      'src/engine/agentDetail.ts',
    ],
    verifiedLive: {
      date: '2026-09-29',
      evidence:
        "THR-1657. `readers/past.ts` on medium worlds: seed 42 mints 2 `seek_revenge` + 2 `chase_the_wonder` (2 wonders skipped `no_free_slot`), seed 99 mints 2 + 1 (3 skipped `no_free_slot`); decider headcount at t0 is 20 / 23 with the pass on and off alike. Headless seed-42 medium CLI: both revenge drives are still `active` at tick 60 with heat cooled 1.0 → 0.82 by the milestone pass, and one heir (`agent_garrison_culture_1`) runs `cell.destroy.monster` and `cell.destroy.power` undertakings sourced from `ambition_seek_revenge`. The heavy test `worldPast-generatedWorld.test.ts` proves on a generated world that each revenge heir is kin of the dead commander both ways, a member of the losing Realm, and holds a grievance naming the winning Realm's living leader, and that no ambient or dead actor holds a past ambition.",
    },
  },
  // -- Descent becomes a want: Raise the Old Banner (THR-1658) -------------
  // What this row makes impossible: worldgen writing descent on a quarter of the
  // mortals on a dead empire's land while nothing at play time ever read it as a want.
  {
    id: 'descent-gates-old-banner-drive',
    producerSystem: WORLDGEN,
    consumerSystem: AMBITIONS,
    intent:
      "A deciding mortal descended from a dead empire (`backstoryStrata` `relation: 'descent'`) may take up Raise the Old Banner when a slot frees at re-evaluation — never at t0, never as a spotlight pull — and finishes it by standing on an elder ruin of that empire and taking ground on its old land since the drive began. No culprit, no heat; the edge's `mintedByLabel` names the blood.",
    ulTerms: ['Location', 'Place'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['backstoryStrata', 'requiresDescent', 'descentCultureIds', 'agent_at_ancestral_ruin', 'agent_took_ancestral_ground', 'agent_rooted_off_ancestral_land', 'historicalCultureOfRegion'],
      module: 'src/engine/descent.ts',
    },
    writeSites: ['src/engine/worldPast.ts'],
    readSites: [
      'src/engine/descent.ts',
      'src/engine/ambitionSelection.ts',
      'src/engine/ambitionTick.ts',
      'src/engine/graphConditions.ts',
    ],
    verifiedLive: {
      date: '2026-10-04',
      evidence:
        "THR-1658. `readers/old-banner.ts`, medium, 300 ticks, before (main dca9681d) / after: the t0 pursuit digest, decider count (20 / 23 / 22) and past mints (4 / 3 / 4) are identical on seeds 42 / 99 / 7 — the gate fails closed on every t0 snapshot. Seed 7: heir `ind_3` takes the drive at t75 (`mintedByLabel` 'the old blood of the Seed Overgrowth', no grievance) and meets `old_stones`; no non-heir or non-decider ever holds it. Seeds 42 / 99: the one freed heir is eligible and ranks first but the slot is refilled before the 75-tick refill pass. The heavy test `descent-generatedWorld.test.ts` proves on a generated world that writer and reader agree on every descended mortal's old land and that a freed deciding heir takes the drive with the label.",
    },
  },
  // -- The opening: the meeting's bond is what makes a First (THR-1605 S1) ---
  // Audit-on-touch row for the plan `2026-09-27-thr-1605-the-opening.md`. The
  // meeting writes one `thread` edge at court position `the_first`; that edge is
  // the only thing that makes a mortal The First. `isFirstBonded` is its single
  // reader in the meeting module (the doom wake, spine gift gates and first-screen
  // reveal of S2/S4/S5 read through it), and attention promotes the First's
  // background encounters to shaping on the same court position.
  {
    id: 'meeting-bond-writes-the-first',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Meeting The First ends in a bond: the chosen mortal gets a `thread` edge at court position `the_first`, and from then on the game treats them as the player\'s First — the meeting stops offering itself, and their encounters are raised to shaping attention. Since THR-1644 the Agent Thread card writes the same position when the god holds no First, so the meeting is the first route to a First, not the only one.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['the_first'],
      module: 'src/engine/meetingEncounter.ts',
    },
    writeSites: ['src/engine/meetingEncounter.ts', 'src/engine/threadingRite.ts'],
    readSites: ['src/engine/attentionTier.ts'],
  },
  // -- The First keeps her trade (THR-1982 / THR-1984) ---------------------
  // The failure this exists to prevent: the meeting showed a healer and saved none
  // of it, so every role reader treated The First as roleless and five job-cast
  // chapters recast her as an archivist, a prophet, a magistrate.
  {
    id: 'meeting-writes-first-trade',
    producerSystem: ENCOUNTERS,
    consumerSystem: ECONOMY,
    intent:
      'The bond writes the trade the player read onto The First — `npcRole` for every role reader (role affinity, Means at birth, caster tradition, the binder census, the job-cast chapter filter) and `tradeWord` for what the sheet, the land index and the header print. Written before Means is born, so a healer First is born with a healer\x27s Means.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['npcRole', 'tradeWord', 'writeFirstTrade'],
      module: 'src/engine/firstTrade.ts',
    },
    writeSites: ['src/engine/meetingEncounter.ts', 'src/engine/gameInit.ts'],
    readSites: ['src/engine/mortalMeans.ts', 'src/engine/encounterFilterPipeline.ts', 'src/engine/views/subjects/personRows.ts'],
  },
  // -- The threading rite S1: one writer, The First is the first (THR-1644) ---
  // The failure these exist to prevent: "The First" and "the first mortal the god
  // threads" were two unconnected mechanisms — a player who threaded someone before
  // the meeting got an ordinary thread and still had the meeting ahead of them —
  // and every thread after the First was a one-line toast, because the meeting's
  // outcomes had exactly one writer and it always minted a new mortal.
  {
    id: 'thread-write-resolves-first',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Whoever the god threads first becomes The First: when the god holds no First, the Agent Thread card writes its thread at `the_first` with the journey fields the meeting writes, so every First perk — shaping attention, the journey, the doom wake, the gold thread — follows with no per-perk change.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'function',
      symbols: ['resolveThreadWrite'],
      module: 'src/engine/threadingRite.ts',
    },
    // The resolver writes the position; the executor's thread write is where it
    // lands on the edge. The `the_first` readers downstream are the
    // `meeting-bond-writes-the-first` row's, unchanged.
    writeSites: ['src/engine/threadingRite.ts'],
    readSites: ['src/engine/graphOpExecutor.ts'],
  },
  {
    id: 'rite-applies-outcomes',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      'Every thread plays a rite, and one writer lands its outcomes on the mortal — the value pole the tests bent, the reach the spark invested, the scar, and how they took the thread — for the meeting\'s invented soul and for a mortal the card threaded alike.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'function',
      symbols: ['applyThreadingRite'],
      module: 'src/engine/threadingRite.ts',
    },
    // The writer is defined once; the meeting (create-then-apply) and the rite
    // queue (bond without a hand) are the two routes that run it.
    writeSites: ['src/engine/threadingRite.ts'],
    readSites: ['src/engine/meetingEncounter.ts', 'src/engine/threadingRiteQueue.ts'],
  },
  // THR-1754 (THR-1644 S2): the rite on screen. The drain's pending rite is the
  // surface's whole input; the surface gathers the hand and closes the rite back
  // through the one writer, which also leaves the history the sheet reads.
  {
    id: 'pending-rite-opens-surface',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Every mortal the god threads with the Agent Thread card gets a rite on screen with their real face, shaped by how many the god has threaded, and it waits until nothing else is open.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'function',
      symbols: ['drainThreadingRites', 'closeThreadingRite', 'planThreadingRite'],
      module: 'src/engine/threadingRiteQueue.ts',
    },
    writeSites: ['src/engine/threadingRiteQueue.ts'],
    readSites: ['src/components/Game/GameView.tsx', 'src/components/ThreadingRite/ThreadingRite.tsx'],
  },
  {
    id: 'rite-history-feeds-sheet',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      "A mortal's sheet remembers when and how they took the god's thread — \"Bound in spring, Year 1 — took your thread in doubt.\" — in the same reception word the rite showed.",
    ulTerms: ['The First'],
    mechanism: {
      kind: 'function',
      symbols: ['applyThreadingRite', 'getRiteSheetLine'],
      module: 'src/engine/threadingRite.ts',
    },
    writeSites: ['src/engine/threadingRite.ts'],
    readSites: ['src/engine/agentDetail.ts'],
  },
  // THR-1755 (THR-1644 S3, D5): The First's mark — one god-given trait in the
  // spark's (or primary) reach, granted by the rite writer at a the_first bond and
  // read by capability (as any trait) and by the sheet's mark chip.
  {
    id: 'first-mark-raises-reach',
    producerSystem: ENCOUNTERS,
    consumerSystem: TRAITS,
    intent:
      "The First carries the god's mark: one blessing in their spark's reach, granted at the bond on either route, worth a companion's skill in that reach and shown on their sheet.",
    ulTerms: ['The First'],
    mechanism: {
      kind: 'function',
      symbols: ['grantFirstMark', 'getFirstMarkDisplay'],
      module: 'src/engine/firstMark.ts',
    },
    writeSites: ['src/engine/threadingRite.ts', 'src/engine/gameInit.ts'],
    readSites: ['src/engine/agentDetail.ts'],
  },
  // -- The opening S2: the doom clock waits for The First (THR-1646) --------
  // Audit-on-touch rows for Doom Clock & Journey. The failure these exist to
  // prevent: a round-1 cold tester's world ended in Summer Year 1, ten real
  // minutes in, before they had met anyone. The clock now sleeps until the bond,
  // and the Unmaking has a floor measured from the wake.
  {
    id: 'first-bond-wakes-doom',
    producerSystem: ENCOUNTERS,
    consumerSystem: DOOM,
    intent:
      'The Unmaking starts counting when you first reach down: the doom clock does not move until The First is bonded, and the tick it wakes is recorded as the start of the run.',
    ulTerms: ['The First', 'Doom Clock'],
    mechanism: {
      kind: 'function',
      symbols: ['isFirstBonded'],
      module: 'src/engine/meetingEncounter.ts',
    },
    writeSites: ['src/engine/meetingEncounter.ts'],
    readSites: ['src/engine/phaseDoom.ts'],
  },
  {
    id: 'doom-floor-holds-unmaking',
    producerSystem: DOOM,
    consumerSystem: DOOM,
    intent:
      'No world ends before its First has had a life: however fast the clock is pushed, the Unmaking cannot begin until a floor of ticks has passed since the doom woke at the bond.',
    ulTerms: ['Doom Clock', 'The First'],
    mechanism: {
      kind: 'state-field',
      symbols: ['wokeAtTick', 'doomFloorMetAtTick', 'DOOM_MIN_RUN_TICKS_AFTER_BOND'],
      module: 'src/engine/doomClock.ts',
    },
    writeSites: ['src/engine/phaseDoom.ts', 'src/engine/doomClock.ts'],
    readSites: ['src/engine/orchestrator.ts'],
  },
  // THR-2207 (plan 2026-11-13-thr-2202 slice 2): Stay the Unmaking — a sustained god
  // card whose active control effect keeps a doom_rate_multiplier override on the god.
  {
    id: 'held-control-slows-doom',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: DOOM,
    intent:
      'Stay the Unmaking slows the Unmaking while the god pays to hold it: an active control effect carries a doom_rate_multiplier override on its owner, kept in the persisted rule-override store for exactly as long as the effect is active, and the doom clock applies the folded multiplier to each tick\x27s advance without ever storing it.',
    ulTerms: ['Doom Clock', 'Essence'],
    mechanism: {
      kind: 'function',
      symbols: ['syncControlRuleOverrides', 'ownerRuleOverride', 'advanceDoomClock'],
      module: 'src/engine/controlEffectSpawn.ts',
    },
    writeSites: ['src/engine/controlEffectSpawn.ts', 'src/engine/phaseControlEffects.ts'],
    readSites: ['src/engine/phaseDoom.ts', 'src/engine/doomClock.ts'],
    verifiedLive: {
      date: '2026-11-14',
      evidence: 'THR-2207. doomStayTheUnmaking.test.ts: spawnControlEffect on the god (targetId = actorId) carries ownerRuleOverride doom_rate_multiplier 0.75 (0.9 on success_at_cost); phaseControlEffects writes the override, and 240 ticks of phaseDoom + phaseControlEffects advance the clock 180 (an unheld run advances 240) while draining 0.15 × 240 from the primary pool; a purse that runs dry lapses the effect with essence_depleted, the override leaves with it, and the next 10 ticks advance 10. Before the fix, phaseDoom wrote the multiplied tickModifier back into state, so a 0.5 multiplier for 100 ticks advanced the clock about 1 tick; after it, 50.',
    },
  },
  {
    id: 'doom-progress-paces-first-journey',
    producerSystem: DOOM,
    consumerSystem: DOOM,
    intent:
      'The First\x27s hero\x27s journey moves with the doom clock: its phases are fractions of doom progress, so a longer clock that starts at the bond stretches the whole call-to-return arc inside every run.',
    ulTerms: ['Doom Clock', 'The First'],
    // Keyed on the state field: `phaseDoom` writes `doomClock` (its `progress`),
    // and `phaseJourneyBeat` reads `state.doomClock` to place the beat thresholds
    // (`getJourneyPhase`). The journey never reads the tick, only the fraction.
    mechanism: {
      kind: 'state-field',
      symbols: ['doomClock'],
      module: 'src/engine/journeyEngine.ts',
    },
    writeSites: ['src/engine/phaseDoom.ts'],
    readSites: ['src/engine/journeyEngine.ts'],
  },
  // THR-2240: the warm recap says Doom moved during the warm-up.
  {
    id: 'doom-stage-feeds-warm-recap',
    producerSystem: DOOM,
    consumerSystem: NARRATIVE,
    intent:
      'The warm recap says Doom moved (THR-2240). `snapshotWarmRecap` (`engine/views/warmRecap.ts`) records `doomClock.currentStage` before the warm-up; `buildWarmRecap` compares it at arrival and, when a stage passed, adds "Doom took a step while you were away: {stage}." with the stage name from `doomDefinition`, plus "Stay the Unmaking slows it." when the god already holds the card (`unlockedActionIds`). A snapshot without a stage gives no line. Read only.',
    ulTerms: ['Doom Clock'],
    mechanism: {
      kind: 'state-field',
      symbols: ['doomClock'],
      module: 'src/engine/views/warmRecap.ts',
    },
    writeSites: ['src/engine/phaseDoom.ts'],
    readSites: ['src/engine/views/warmRecap.ts'],
  },
  // THR-2226 (plan 2026-11-14-thr-2204-put-the-god-in-the-climax, slice 1): the Ordeal
  // is rolled. The choice is a lean on the roll, never a result (Law 10).
  {
    id: 'ordeal-roll-writes-thread-outcome',
    producerSystem: DOOM,
    consumerSystem: DOOM,
    intent:
      'The First\x27s Ordeal is decided by a roll on the First\x27s marble bag at a difficulty fitted to "Uncertain", which the god\x27s choice only leans on; the band the roll lands is written to the thread edge as the Ordeal outcome the Return reads, never the outcome a choice names.',
    ulTerms: ['The First'],
    // `recordJourneyChoice` → `rollOrdeal` (resolveStepCore on the stored fitted
    // difficulty, d100 from `drawLuckRoll`, the core's own draw from the keyed
    // `journey.ordeal` stream) → `applyBeatChoice` writes `ordealOutcome` on the
    // thread edge (the band and whether the god leaned ride only on the
    // `journey.ordeal_roll` trace, as `band` / `godPaid`). `executeReturn` reads
    // `ordealOutcome`; the vision's result line reads it back via `readOrdealResult`.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['ordealOutcome', 'rollOrdeal'],
      module: 'src/engine/journeyEngine.ts',
    },
    writeSites: ['src/engine/journeyEngine.ts'],
    readSites: ['src/engine/returnEngine.ts', 'src/components/Game/GameView.tsx'],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2226. ordealRollAndVisionScene.thr2226.test.ts: recordJourneyChoice on an Ordeal vision deals one draw from the First\x27s bag (bagDraws 0 → 1), writes the outcome ORDEAL_BAND_TO_OUTCOME maps the traced band to, ignores a legacy choice\x27s ordealOutcome, and traces journey.ordeal_roll with the stepped-back chance within 0.01 of CLIMAX_BARE_FORECAST; over 200 seeds the full lean wins more Ordeals than stepping back and still loses some.',
    },
  },
  {
    id: 'vision-reads-first-scene',
    producerSystem: WORLDGEN,
    consumerSystem: DOOM,
    intent:
      'A journey vision reads where the First is and what they are doing before it picks its moment: a moment that fits the scene wins, one tagged for another scene is never drawn while a fitting one exists, and the setup opens on the place and the activity.',
    ulTerms: ['The First'],
    // `readVisionScene` reads the First\x27s `located_at` target (resolved to its
    // Location for the name and subtype) and an active undertaking\x27s verb from
    // `strategicState.projects`; `selectTemplate` scores and filters by `scenes`;
    // `openWithScene` writes the opener into the setup.
    mechanism: {
      kind: 'function',
      symbols: ['readVisionScene', 'sceneFit', 'openWithScene'],
      module: 'src/engine/journeyEngine.ts',
    },
    writeSites: ['src/engine/journeyEngine.ts', 'src/data/vision-scene-content.ts'],
    readSites: ['src/engine/journeyEngine.ts', 'src/components/Game/stage/useStageDebugBridge.ts'],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2226. ordealRollAndVisionScene.thr2226.test.ts: every LOCATION_SUBTYPES entry and every undertaking verb maps to an activity; a shrine reads worship and a battleground conflict; over 200 seeds a worship scene picks the worship-tagged variant over a conflict-only one scored higher, and with no fitting variant the tagged one still plays.',
    },
  },
  // THR-2227 (plan 2026-11-14-thr-2204-put-the-god-in-the-climax, slice 2): the
  // Apotheosis is the biggest hand of the run, at the step that decides it.
  {
    id: 'climax-fit-sizes-apotheosis-hand',
    producerSystem: DOOM,
    consumerSystem: ENCOUNTERS,
    intent:
      'When an Apotheosis step is entered, its difficulty is fitted once so the no-card forecast reads "Uncertain" for this mortal, and the First\x27s chapters the god paid into earn up to two extra cards on the deciding step; the Stage, the forecast and the roll all read that one stored value, and no other step\x27s hand changes.',
    ulTerms: ['The First'],
    // `ensureClimaxFits` (orchestrator, after unified_action_progress and after
    // encounter_seeding) → `UnifiedAction.climaxFit` → `resolveStepDefinition` hands
    // every reader the fitted difficulty and the earned `deal.count`; `dealHand` reads
    // the step\x27s own `handMax` / `handMaxTotalDelta`. Earned slots read
    // `chapterArchive[].godPaid` via `apotheosisEarnedSlots`.
    mechanism: {
      kind: 'state-field',
      symbols: ['climaxFit', 'ensureClimaxFits', 'apotheosisEarnedSlots'],
      module: 'src/engine/climaxFit.ts',
    },
    writeSites: ['src/engine/climaxFit.ts', 'src/engine/orchestrator.ts', 'src/engine/chapterArchive.ts'],
    readSites: [
      'src/engine/unifiedActionLifecycle.ts',
      'src/engine/encounters/dealHand.ts',
      'src/engine/views/stage/buildNudgePhaseModel.ts',
    ],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2227. agency census, seeds 42 / 7 / 1234 to tick 470: every Apotheosis step 1 was held with 8 cards (hands-off) and its bare chance read uncertain (0.41-0.50); the played arm dealt 9 with the arrival line on seeds 7 and 1234. climaxFit.test.ts pins the earned slots, the stored fit and that no other library step changes its dealer ceiling.',
    },
  },
  {
    id: 'apotheosis-result-writes-thread-edge',
    producerSystem: ENCOUNTERS,
    consumerSystem: DOOM,
    intent:
      'When an Apotheosis ends, how it ended and whether the god played a card in it are written to the mortal\x27s thread edge once, for the ending and the agency census to read.',
    ulTerms: ['The First'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['apotheosisBand', 'apotheosisGodPaid', 'recordApotheosisResults'],
      module: 'src/engine/climaxFit.ts',
    },
    writeSites: ['src/engine/climaxFit.ts'],
    // THR-2229 — read by the Twilight's beat 2 (`firstEndingLines`) and the agency census.
    readSites: ['src/engine/twilight.ts'],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2229. firstEnding.thr2229.test.ts: an apotheosisBand / apotheosisGodPaid on the First\x27s thread renders beat 2\x27s threshold line ("you spent on him" / "stood alone", "became your Aspect" / "turned away" / "fell back") and traces twilight.first_lines; AgeTwilightScreen.thr2229.test.tsx renders it after the fate line.',
    },
  },
  // THR-2234: the First's Apotheosis follows the Ordeal, once; the Return waits for it.
  {
    id: 'first-apotheosis-follows-ordeal',
    producerSystem: DOOM,
    consumerSystem: DOOM,
    intent:
      'The First is offered the Apotheosis once, after the Ordeal vision is answered and before the Return, which waits while the offer is due, seeded or being played (until the Doom reaches 95%); other threaded mortals keep the tier-4 hold and the re-offer cooldown.',
    ulTerms: ['The First'],
    // `seedApotheosisEncounters` reads the journey thread\x27s `beatHistory` through
    // `firstApotheosisStep` and stamps `apotheosisOfferedForJourney` /
    // `apotheosisPassedForJourney`; `phaseJourneyBeat` reads `isFirstApotheosisPending`
    // (the stamps, `pendingEncounterSeeds` and the unresolved Apotheosis action) before
    // the Return, traced `journey.return_waits`.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['apotheosisOfferedForJourney', 'apotheosisPassedForJourney', 'firstApotheosisStep', 'isFirstApotheosisPending'],
      module: 'src/engine/aspects.ts',
    },
    writeSites: ['src/engine/aspects.ts'],
    readSites: ['src/engine/aspects.ts', 'src/engine/journeyEngine.ts'],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2234. apotheosisAfterOrdeal.thr2234.test.ts: 500 ticks at tier 4 before the Ordeal offer nothing; the premonition fires on the Crisis answer and the one offer on the Ordeal answer; a second threaded mortal is offered at 60 and re-offered every 90; a First at tier 3 is passed and the Return fires; the Return holds while the Apotheosis is seeded or active and fires at the 0.95 cap. Journey probe on seeds 42 / 99 / 7, both arms: see the THR-2234 status file.',
    },
  },
  // THR-2229 (plan 2026-11-14-thr-2204-put-the-god-in-the-climax slice 4): the end of
  // the age tells this run's First from the thread edge — the Ordeal's band, whether the
  // god paid and how hard it leaned (written with the roll), and the Return's ending.
  {
    id: 'first-thread-tells-the-ending',
    producerSystem: DOOM,
    consumerSystem: DOOM,
    intent:
      'What the god did with its First is kept on the First\x27s thread — how the Ordeal was leaned on and how it landed, and which Return ending closed the story — and the end of the age reads it back: the Twilight says it in beat 2, the harvest summary leads with the First\x27s ending, and Threads names a First who is gone or transcended.',
    ulTerms: ['The First'],
    // `applyBeatChoice` writes `ordealBand` / `ordealGodPaid` / `ordealLean` beside
    // `ordealOutcome`; `applyReturnOutcome` writes `returnEnding`. `readFirstStory`
    // (cycleEnd) finds the First through the thread a Return closed; `firstEndingLines`
    // (twilight) renders the lines; `getThreadedNodes` (retinue) sets `endingWord`.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['ordealBand', 'ordealGodPaid', 'ordealLean', 'returnEnding'],
      module: 'src/engine/journeyEngine.ts',
    },
    // A death sweeps the thread: `markMortalDead` copies these facts into the god's
    // `firstRemembered` note, which `readFirstStory` reads back.
    writeSites: ['src/engine/journeyEngine.ts', 'src/engine/returnEngine.ts', 'src/engine/agentLifecycle.ts'],
    readSites: ['src/engine/twilight.ts', 'src/engine/cycleEnd.ts', 'src/engine/retinue.ts'],
    verifiedLive: {
      date: '2026-11-15',
      evidence: 'THR-2229. firstEnding.thr2229.test.ts: applyBeatChoice writes the Ordeal band, godPaid and lean; applyReturnOutcome writes returnEnding for all six endings; a returned First is still found by the Twilight; the Ordeal line reads pour / steady / stepped back and "still … broke"; the harvest summary leads with the First and drops the second clause when it is the First; a vanished First reads "Gone" in Threads and a transcended one "Transcended".',
    },
  },
  // THR-1647 (plan 2026-09-27-thr-1605-the-opening S4): the opening's spine gifts
  // 1–4 wait for the player — one act (cast, avatar move, Follow) between gifts,
  // or an idle fallback — instead of arriving back to back on a turn timer.
  {
    id: 'player-acts-pace-spine-gifts',
    producerSystem: PROGRESSION,
    consumerSystem: PROGRESSION,
    intent:
      'The god\x27s gifts arrive between the player\x27s own acts: after one opening gift resolves, the next waits until the player has cast, moved the avatar or followed a mortal — or until an idle fallback has run — so the opening never stacks popups before the player has acted.',
    ulTerms: ['Ascendant Beat', 'The First'],
    // Keyed on the state field: `commitPlayerCast`, `followAgent` and the avatar
    // move command write `playerActCount` (through `recordPlayerAct`); the beat
    // director reads it in `spineGateBlockedBy` against the count stamped when the
    // last spine gift resolved.
    mechanism: {
      kind: 'state-field',
      symbols: ['playerActCount'],
      module: 'src/engine/ascendantBeat.ts',
    },
    writeSites: [
      'src/engine/playerActs.ts',
      'src/engine/playerCastDispatch.ts',
      'src/engine/followedAgents.ts',
      'src/components/Game/hooks/useViewNavigation.ts',
    ],
    readSites: ['src/engine/ascendantBeat.ts'],
  },
  // THR-1640 (plan 2026-09-27-thr-1633-written-encounters-land S3): a spotlight
  // mortal at a guild hall is offered a join at every hall, weighs it by guild fit,
  // and a join that resolves in a success band becomes a membership. The legacy hook
  // walked `encounterProgress`, which no production path fills, so it never did.
  {
    id: 'spotlight-mortal-joins-guild',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'A spotlight mortal who chooses a guild join and resolves it in a success band becomes a member of that guild — the unified-action resolution writes the `member_of` edge every faction reader counts, so the deciding mortals the player watches belong to the guilds whose content they are offered.',
    ulTerms: ['Faction', 'Spotlight tier'],
    // Keyed on the edge: `processResolvedFactionLifecycleAction` writes `member_of`
    // (through `processFactionJoinOutcome`) at the newly-resolved transition; the
    // lifecycle generator and the funnel read it back through the membership query.
    mechanism: {
      kind: 'edge-prop',
      symbols: ['processResolvedFactionLifecycleAction', 'getFactionMembershipEdges'],
      module: 'src/engine/factionOutcome.ts',
    },
    writeSites: ['src/engine/factionOutcome.ts', 'src/engine/orchestrator.ts'],
    readSites: [
      'src/engine/factionQuestGeneration.ts',
      'src/engine/guildJoinFunnel.ts',
    ],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1640. `readers/guild-join.ts 42,99 200` with `PROBE=0` (the probe writes engine state, so the probed world is not the unprobed one): on `origin/main` 7 joins fired on seed 99, 3 landed in a success band, 0 memberships; with the live hook, joins resolved `success`/`success_at_cost`/`critical_success` write `member_of` every time (seed 42: 13 of 13 landed joins, seed 99: 17 of 17), and spotlight mortals belong to 7 · 5 non-Realm guilds at t200 (was 1 · 1). `readers/reach.ts 42,99 200`: first-gate `no_deciding_member` 83 · 84 → 35 · 37; drawable fired 161 → 159 (floor 121). Spotlight count at t200 19 · 20, unchanged. Unit: `guildJoinsSpotlight.test.ts` (13).',
    },
  },
  {
    id: 'guild-social-templates-reach-shared-members',
    producerSystem: FACTIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Two members of the same guild who meet are offered that guild\'s own social scenes — the Arcane Circle\'s lecture, the Mercenary Company\'s sparring ring — so belonging to a guild changes who a mortal spends an evening with and what they do there.',
    ulTerms: ['Faction', 'Encounter'],
    // Keyed on the definition's id list: `socialTemplateIds` names the templates, and the
    // social generator resolves them through the unified registry for any two mortals
    // whose `member_of` edges share a `factionDefId`.
    mechanism: {
      kind: 'function',
      symbols: ['getSharedFactionSocialTemplates', 'socialTemplateIds'],
      module: 'src/engine/socialEncounterGeneration.ts',
    },
    writeSites: [
      'src/data/arcane-circle-definition.ts',
      'src/data/builders-fellowship-definition.ts',
      'src/data/civic-guard-definition.ts',
      'src/data/faction-definitions.ts',
      'src/data/holy-order-dawn-definition.ts',
      'src/data/lorekeepers-covenant-definition.ts',
      'src/data/mercenary-company-definition.ts',
      'src/data/merchant-consortium-definition.ts',
      'src/data/rangers-brotherhood-definition.ts',
      'src/data/temple-of-spheres-definition.ts',
      'src/data/thieves-guild-definition.ts',
      'src/data/underking-court-definition.ts',
    ],
    readSites: ['src/engine/socialEncounterGeneration.ts'],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1641. Before: 39 guild `.social.` templates, 0 fired — the lookup read `FACTION_ENCOUNTER_TEMPLATES` (only the Adventurers\' six) and ten of eleven definitions listed ids no file defines. After (ids repaired, resolved through `getUnifiedTemplateById`, the reserved slot rotated by `FACTION_SOCIAL_SLOT_ROTATE`): `readers/reach.ts 42,99 200` fired 18 distinct guild `.social.` templates (gate ≥ 10) — without the rotation 9, each the first entry in its guild\'s list. Unit: `guildSocialTemplates.test.ts` (6), both directions of the id contract.',
    },
  },
  {
    id: 'location-trait-tags-have-bearers',
    producerSystem: TRAITS,
    consumerSystem: ENCOUNTERS,
    intent:
      'Every word the place-trait table keys on is carried by enough encounters that a marked town really does draw different stories — a welcoming town more trade and help, blood-soaked ground more duels — instead of a row whose tags nothing wears.',
    ulTerms: ['Location Trait', 'Encounter'],
    // The table's keys are read through `effectiveTags`; the encounter kind now projects
    // the raw entries' `encounterType` (`tagFields`), which is what gives the rekeyed
    // rows (`#assist`, `#steal`, `#duel`, `#explore`, `#lead`) their bearers.
    mechanism: {
      kind: 'function',
      symbols: ['LOCATION_TRAIT_ENCOUNTER_BONUS', 'locationTraitBonusFor', 'templateEffectiveTags', 'tagFields'],
      module: 'src/engine/locationTraitBonus.ts',
    },
    writeSites: [
      'src/data/location-trait-constants.ts',
      'src/data/content-objects.ts',
      'src/data/contentEntryTags.ts',
    ],
    readSites: ['src/engine/locationTraitBonus.ts', 'src/engine/encounterScoring.ts'],
    verifiedLive: {
      date: '2026-09-28',
      evidence:
        'THR-1641. Before: 9 of the table\'s tags (plus `#loss`, `#fear`) had 0 drawable bearers; `npm run census:location-traits` read FLAT for blood-soaked (seed 42) and welcoming + blood-soaked (seed 99). After the rekey: every table tag has ≥ `LOCATION_TRAIT_TAG_MIN_BEARERS` (5) drawable bearers (lowest `#thieves_errand` 5, `#steal` 9); census reads MOVES for blood-soaked on seed 42 (`#duel` 14.4% at marked places vs 4.9% unmarked) and welcoming on seed 99 (`#heart` 32.8% vs 21.6%). Unit: `locationTraitBonus.test.ts` bearer-floor test.',
    },
  },
  // ── Encounter stakes line (THR-1727) ──────────────────────────────────────
  {
    id: 'encounter-stakes-line-reaches-veil-ledger-badge-row',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'An encounter is named by one formula sentence — "Passing through Sacred Grove, Vara must cross the rotten toll bridge — or go into the river with the pack." — and its ending by the same parts: "Vara went into the river with the pack." The veil, the Chapter Ledger, the encounter badge and the agent thread row all read the same line, so a story is called one thing everywhere.',
    ulTerms: ['Encounter', 'UnifiedActionTemplate'],
    // The template carries the authored parts (`stakes`); the tick path freezes why
    // the mortal is here (`stakesContext`) so the opening line and the result line
    // share one lead. Retires the THR-972 motive intro line read. THR-1728: every
    // encounter template authors `stakes` (the write site is each encounter data file;
    // the two below stand for them), the Composition Contract requires it, and the veil
    // never falls back to `template.description` — it shows the opening prose instead.
    mechanism: {
      kind: 'function',
      symbols: ['stampStakesContext', 'buildStakesLine', 'buildResultLine', 'stakesLineForAction', 'rememberedStakesLine'],
      module: 'src/engine/encounters/stakesLine.ts',
    },
    writeSites: [
      'src/data/encounters/vertical-slice.ts',
      'src/data/encounter-content.ts',
      'src/engine/orchestrator.ts',
      'src/engine/chapterArchive.ts',
    ],
    readSites: [
      'src/engine/views/stage/buildUnifiedEncounterStageModel.ts',
      'src/engine/threadedChapters.ts', // THR-1893: the ledger's rows moved out of ChapterLedger.tsx
      'src/components/Game/encounterStakesRows.ts',
      'src/debug-bridge.ts',
      'src/data/content-eval/encounterStakesRules.ts',
    ],
    verifiedLive: {
      date: '2026-10-04',
      evidence:
        'THR-1727. Browser, `?view=game&seeded&size=medium&spawn=encounter.slice.unsafe_bridge`: `__DEBUG.getEncounterStakes()` → hasStakes true, built line === rendered DOM line ("Passing through Sacred Grove, Vara must cross the rotten toll bridge — or go into the river with the pack."), no `nudge-motive-intro`. With `&outcome=failure` (pin verdict band_rendered) the Chapter Ledger row and the thread row read "Vara turned back to the long ford and lost the day."; with `&outcome=critical_failure` "Vara went into the river with the pack." — each matching the band prose on screen. CLI seed 42 medium, tick 30: 105 of 105 unified actions carry a stamped `stakesContext`, none live unstamped.',
    },
  },
  // ── The First asks (THR-1715) ─────────────────────────────────────────────
  {
    id: 'routine-flag-keeps-daily-life-off-notifications-and-ledger',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Daily life: a raw encounter authored `threatRating: "trivial"` is a chore. It still happens and archives, but it never raises an encounter notification, never fills the Chapter Ledger\'s default view or badge (the Daily-life chip lists it), and is the only thing a pause-mode mortal starts during her story breath. Without it the skimmer\'s quit point returns: "14 chapters by herself in seconds".',
    ulTerms: ['Daily life', 'Chapter Ledger'],
    mechanism: {
      kind: 'function',
      symbols: ['isRoutineTemplate', 'isRoutineChapter'],
      module: 'src/engine/attentionCadence.ts',
    },
    writeSites: ['src/data/encounter-content.ts', 'src/engine/chapterArchive.ts'],
    readSites: [
      'src/engine/encounterVisibility.ts',
      'src/engine/encounterFilterPipeline.ts',
      'src/engine/threadedChapters.ts', // THR-1893: the ledger's default view and count, shared by the Ledger tab
      'src/engine/openingReveal.ts', // THR-2060: only The First's non-routine chapters pace the opening arrivals
      'src/debug-bridge.ts',
    ],
  },
  {
    id: 'story-breath-anchor-paces-pause-mode-chapters',
    producerSystem: NARRATIVE,
    consumerSystem: ENCOUNTERS,
    intent:
      'The First is born asking: her story chapters stop the world. When one ends, her thread records the tick, and for PAUSED_STORY_BREATH_TICKS she starts no new story chapter (about two days of ordinary life), so halting for every moment that matters never becomes a drumbeat.',
    ulTerms: ['Daily life', 'Chapter'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['lastStoryChapterEndTick'],
      module: 'src/engine/attentionCadence.ts',
    },
    writeSites: ['src/engine/attentionCadence.ts', 'src/engine/orchestrator.ts'],
    readSites: ['src/engine/attentionCadence.ts', 'src/engine/encounterFilterPipeline.ts', 'src/debug-bridge.ts'],
  },
  // ── The firing rhythm (THR-1218 S1) ───────────────────────────────────────
  {
    id: 'story-start-anchor-and-tellings-cap-pace-paused-mortals',
    producerSystem: ENCOUNTERS,
    consumerSystem: ENCOUNTERS,
    intent:
      'A followed mortal rarely tells the same story twice. Agent decision stamps the tick a paused mortal starts a story chapter on her thread; her story drought counts from it. Her attempt counts (familiarityRecord) cap each story at PAUSED_STORY_MAX_TELLINGS while she is not in a drought of STORY_DROUGHT_RELAX_TICKS, and the five-day repeat floor covers every paused mortal, not only The First. No count cap anywhere (Law 29).',
    ulTerms: ['Chapter', 'Daily life'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['lastStoryChapterStartTick', 'applyStoryTellingsCap', 'isPausedThreadActor'],
      module: 'src/engine/attentionCadence.ts',
    },
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/attentionCadence.ts'],
    readSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/attentionCadence.ts', 'src/debug-bridge.ts'],
  },
  // ── The restless road (THR-1959, THR-1218 S2) ─────────────────────────────
  {
    id: 'restless-road-reaches-chronicle',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'A followed mortal six days without a story, with none she can draw where she stands, goes looking for one: agent decision sets her moving to the nearest place that holds one (forced travel\'s path, startTravelTo) and the Chronicle says so in one line whose two names are declared links. The tick event carries its segments; phaseNarrative hands them to the Chronicle entry, and ChronicleEntryCard renders each referenced segment through EntityLink (Laws 2, 21).',
    ulTerms: ['Chapter', 'Chronicle'],
    mechanism: {
      kind: 'event',
      symbols: ['buildRestlessRoadEvent', 'segments', 'lastRestlessRoadTick', 'restlessRoadCheckTick'],
      module: 'src/engine/restlessRoad.ts',
    },
    // THR-2214: the path's road is a second producer — The First walks to her path's work.
    writeSites: ['src/engine/phaseAgentDecision.ts', 'src/engine/restlessRoad.ts', 'src/engine/firstPathRoad.ts'],
    readSites: ['src/engine/orchestrator.ts', 'src/components/Game/ChronicleEntryCard.tsx', 'src/debug-bridge.ts'],
  },
  // ── The chosen path comes back (THR-1988) ─────────────────────────────────
  {
    id: 'first-path-recall-pins-first-chapter',
    producerSystem: NARRATIVE,
    consumerSystem: ENCOUNTERS,
    intent:
      'The path chosen on "What will they become?" comes back in The First\'s first chapter after the bond. The tick path pins that one chapter on her thread once; the encounter stage only reads the pin, so a re-render never repeats the line and a later chapter never gets it. THR-2156: every other chapter of hers the path pulls (Reach one of the path\'s two and a motivation naming one of its themeAxes) opens with the fit line instead ("Fits the reader of secrets."); firstPathFitFor reads the same pin so the recall chapter never shows both.',
    ulTerms: ['Chapter'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['firstPathRecalledActionId', 'noteFirstPathRecall', 'firstPathRecallFor', 'firstPathFitFor'],
      module: 'src/engine/firstPath.ts',
    },
    writeSites: ['src/engine/firstPath.ts', 'src/engine/orchestrator.ts'],
    // THR-2214: the Crossroads row reads the snapshot's fitsPath and shows the same fit line.
    readSites: ['src/engine/views/stage/buildUnifiedEncounterStageModel.ts', 'src/engine/views/subjects/personRows.ts', 'src/engine/views/subjects/crossroadsRow.ts', 'src/debug-bridge.ts'],
  },
  // ── A minimised moment waits (THR-1730) ───────────────────────────────────
  {
    id: 'minimised-step-hold',
    producerSystem: NARRATIVE,
    consumerSystem: ENCOUNTERS,
    intent:
      'The player sets a pause-tier encounter step down (Escape, or Show on map) and it waits for them: the minimise writes a per-step hold on the unified action, and Phase 1 of the unified-action pipeline does not advance a step whose hold is live. A commit or a dismiss clears it; the engine releases it when the step changes, the thread is switched to Lives on, or the action ends. Without it a minimise is a second, accidental "let fate decide". THR-2052: the engine also writes the hold the tick a pause-tier step\x27s beat is posted (holdStepsForPostedBeats, after both visibility passes), so a step whose veil never opened or was replaced waits too. THR-2140: a step that offers the player no move (no authored choices, nudges or dealt hand) is posted resolved with noPlayerMove, is never held and never auto-opens; it plays out. THR-2211: a Fated step whose whole hand is dealt is posted with a fuse deadline, so it is never held either.',
    ulTerms: ['Encounter'],
    mechanism: {
      kind: 'state-field',
      symbols: ['playerHold', 'isPlayerHoldLive', 'progressActionsWithPlayerHolds'],
      module: 'src/engine/playerStepHold.ts',
    },
    writeSites: ['src/components/Game/GameView.tsx', 'src/engine/playerStepHold.ts', 'src/engine/unifiedActionLifecycle.ts', 'src/engine/orchestrator.ts'],
    readSites: [
      'src/engine/unifiedActionResolution.ts',
      'src/components/Game/GameView.tsx',
      'src/components/Game/encounterBadgeModel.ts',
      'src/debug-bridge.ts',
    ],
  },
  // ── Stop the world only for real decisions (THR-2211, plan 2026-11-13-thr-2203 slice A) ──
  {
    id: 'stop-only-for-real-decisions',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'A pause-thread beat stops the world only when it offers the god a move or reports the god\x27s own hand. The step poster gives a step whose whole hand is dealt (no authored nudges) and whose forecast before any card reads Fated a fuse: fatedFuse, and autoResolveTick = tick + FATED_STEP_FUSE_TICKS, so it badges, is never held and never auto-opens, and plays out alone unless opened. The tier comes from baseStepForecastTier, the same call the Stage makes (Law 18). The aftermath poster marks an ending the god took no part in (godPresentForEncounter false: no hand on it and no hand committed, not even an empty one) badgeOnly with its chapter waitWord; the auto-open gate declines it, the badge model reads it as "theirs alone" / "played out without your hand" / "went badly without your hand", and the ending line says the same.',
    ulTerms: ['Encounter'],
    mechanism: {
      kind: 'state-field',
      symbols: ['fatedFuse', 'badgeOnly', 'baseStepForecastTier', 'godPresentForEncounter'],
      module: 'src/engine/encounterVisibility.ts',
    },
    writeSites: ['src/engine/encounterVisibility.ts'],
    readSites: [
      'src/engine/views/stage/encounterNotificationRuntime.ts',
      'src/components/Game/encounterBadgeModel.ts',
      'src/engine/views/stage/buildUnifiedEncounterStageModel.ts',
      'src/debug-bridge.ts',
    ],
  },
  // -- The card names the tier the aftermath named (THR-1815, plan 2026-10-11-thr-1807 § Interface impact) --
  // Both growth roads record the last tier crossing on the agent; the info card lists
  // that domain while it is recent, beyond its normal top N (PC-6: two surfaces agree).
  {
    id: 'tier-cross-reaches-the-info-card',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'When a step crosses a Reach tier, the aftermath says so; the mortal\x27s info card must then list that domain too, even when it is not among their top three. Both growth sites write `lastTierCross = { domain, tick }` on the agent; `getAgentInfoCard` appends that domain, marked "new tier", while it is within `RECENT_TIER_CROSS_WINDOW_TICKS` (48).',
    ulTerms: ['Reach'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['lastTierCross', 'recordTierCross', 'readRecentTierCross'],
      module: 'src/engine/capabilityGrowth.ts',
    },
    writeSites: ['src/engine/unifiedActionResolution.ts', 'src/engine/encounter.ts'],
    readSites: ['src/engine/agentDetail.ts'],
  },
  // ── THR-1931 — the faction purse ─────────────────────────────────────────────────
  // Replaces `settlement-prosperity-funds-armies` (THR-1862): an army is now paid from the
  // faction purse, not judged by its holdings' summed prosperity. That predicate survives
  // in `checkUnderfunded` behind `FACTION_PURSE_ENABLED = false` (rollback) and still
  // governs monster factions, which the purse does not pay.
  {
    id: 'faction-purse-pays-faction-holders',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'Every faction gets a purse the land fills: once a day the faction_purse phase pays whoever holds each controls edge — town tax to ONE tax holder per settlement, place yield, land rent over a realm\'s border hexes, tolls on lanes it controls, and guild work in towns where it keeps a hall or members (the town\'s tax holder takes LANDHOLDER_TAX_RATE). THR-2077: a held town building with a HELD_BUILDING_DUES row (the guild\'s mill) also pays its holder dues, keyed on the Place type and scaled by the town\'s prosperity, booked as place yield. It writes wealth (through applyTreasuryDelta, 0–FACTION_TREASURY_CAP), meansBand and purseLastDay on the faction node. Before THR-1931 no code added to a faction\'s wealth, so every faction sheet read Destitute and the quest, bounty, warehouse and counting-house gates never opened.',
    ulTerms: ['Means', 'Prosperity'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['runFactionPurse', 'readMeansBand', 'readPurseDay', 'applyTreasuryDelta'],
      module: 'src/engine/factionPurse.ts',
    },
    // THR-1932: the crown phase adds fealtyOut / fealtyIn to purseLastDay after the pay day.
    // THR-1974: and armiesPaidByLiege / wagesFromLiege / wagesToVassals; the next pay day's
    // Means band counts the liege's wagesToVassals as upkeep.
    writeSites: ['src/engine/factionPurse.ts', 'src/engine/armySpawning.ts', 'src/engine/phaseFactionActions.ts', 'src/engine/crown.ts'],
    readSites: ['src/engine/views/subjects/factionRows.ts', 'src/engine/factionTopology.ts', 'src/debug-bridge.ts', 'src/components/Game/debug/EconomyDebugTab.tsx'],
    verifiedLive: {
      date: '2026-10-16',
      evidence:
        'THR-1931. factionPurse.test.ts drives the real runFactionPurse against a graph: a realm holding two towns earns town tax at the pivot, rent per border hex and a held place\'s yield, and a miners\' guild in its town hands it LANDHOLDER_TAX_RATE of its work; with a rival also controlling the town, only the border realm collects (the rival\'s townTax is 0 — nothing pays twice). A seed-42 medium headless run shows faction_0 at 121 coin by day 10 and every guild above its opening purse.',
    },
  },
  {
    id: 'faction-purse-pays-armies',
    producerSystem: ECONOMY,
    consumerSystem: 'War, Armies & Battles',
    intent:
      'A faction pays each army\'s upkeep from its purse every day, in army id order, whole armies only and never into debt; an army paid today carries armyState.paidThroughTick = today. Army attrition reads that: an army the purse has not paid for more than one pay day is underfunded, loses UNDERFUNDED_ATTRITION_PENALTY cohesion per tick and, at 0, deserts through the existing disband path. Raising an army from an ambition or agenda costs ARMY_CREATION_GOLD_COST, and the raise gate requires the cost plus a first day in hand.',
    ulTerms: ['Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['paidThroughTick', 'checkUnderfunded', 'canAffordArmy', 'settleUpkeep'],
      module: 'src/engine/factionPurse/upkeep.ts',
    },
    writeSites: ['src/engine/factionPurse.ts', 'src/engine/armySpawning.ts'],
    readSites: ['src/engine/armyAttrition.ts', 'src/engine/armySpawning.ts', 'src/engine/notableAgendas.ts'],
    verifiedLive: {
      date: '2026-10-16',
      evidence:
        'THR-1931. factionPurse.test.ts: checkUnderfunded is false for an army paid this pay day and true for one last paid two days ago; a realm that loses both towns while keeping a regiment reaches Destitute inside 25 days and leaves the regiment unpaid the next pay day; a two-town realm keeps a host paid for 50 days; the opening purse pays every worldgen army through tick 0 so none is underfunded on day one; canAffordArmy refuses one coin short of raise + first day.',
    },
  },
  // THR-1932 — the crown. One edge (`sworn_to`, vassal → liege realm) carries every
  // oath; `src/engine/crown.ts` is its only writer. Four rows: the oath and its tax, the
  // defence read war aims takes, the outline the map draws, and the conquest stamp the
  // coercion and the loyalty pass read.
  {
    id: 'crown-oaths-pay-fealty-tax',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'A realm wins another faction\'s fealty (seek_fealty: coerced after a siege or a taken town, persuaded by protection and standing, or bought with a gift from its purse) and writes one sworn_to edge, vassal → liege. Once a day, right after faction_purse, the crown phase moves loyalty (liege rich or broke, a holding lost, outgrown, outbid), breaks an oath below Distrusted (a relates_to grudge and cooldown, a rebellion when a big realm breaks), then (THR-1974) pays the soldiers the vassal could not (crown-liege-pays-vassal-wages), then moves FEALTY_TAX_SHARE of the vassal\'s day income to the liege through applyTreasuryDelta — after the vassal paid its own soldiers, never into debt — and writes fealtyOut/fealtyIn on both purseLastDay records. A realm with CROWN_MIN_OATHS oaths is a Crown (derived).',
    ulTerms: ['Realm', 'Faction', 'Means'],
    mechanism: {
      kind: 'edge',
      symbols: ['sworn_to', 'executeSeekFealty', 'runCrownPhase', 'fealtyOut', 'fealtyIn'],
      module: 'src/engine/crown.ts',
    },
    writeSites: ['src/engine/crown.ts', 'src/engine/phaseFactionActions.ts', 'src/engine/orchestrator.ts'],
    readSites: [
      'src/engine/crown/crownView.ts',
      'src/engine/crown/fealtySentences.ts',
      'src/components/Game/debug/EconomyDebugTab.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-10-16',
      evidence:
        'THR-1932. crown.test.ts drives the real executeSeekFealty and runCrownPhase on a graph: a realm buys a guild with 30 days of its income from its purse; a two-day siege and a town taken within five days each force a coerced oath; the tax takes the share and floors at 0; a destitute liege\'s vassal at Distrusted breaks with a grudge, a cooldown and a chronicle line naming the reason; a big realm vassal rebels (hostile_to both ways). scripts/measure-crown.ts on seeds 42, 99 and 7 medium over 1080 ticks: a crown forms on every seed, oath income 15–34% of the crowns\' full income at day 60, one-layer held on every tick, no negative wealth.',
    },
  },
  // THR-1944 — an encounter a mortal wins is the crown's second writer route. The
  // aftermath effect resolves its two factions and calls the crown's own writer, so
  // `writeOath` stays the one place a `sworn_to` edge is made.
  {
    id: 'encounter-brokers-oath-of-fealty',
    producerSystem: ENCOUNTERS,
    consumerSystem: FACTIONS,
    intent:
      'A won Faction Unification or a won Warlord\'s Tribute demand fires the faction_broker_fealty aftermath effect from the band\'s outcome table. It swears one faction to the realm the mortal serves (highest-ranked realm membership; that realm\'s own liege when it is sworn) through swearBrokeredOath, which applies every crown rule (crown on, maySwear, an unsworn realm liege, the re-swear cooldown) and writes through writeOath with brokeredBy and, for a demand, forcedBy:demand. The vassal is the warlord\'s company ($cast:warlord) or the best-standing present faction at the mortal\'s town (never the liege\'s enemy). The win replaces the offer score; no gift is paid. A refusal writes nothing and traces its reason. THR-2051 adds a second liege source: a won Tribute Exchange (liegeFrom: scene_town) swears the actor\'s own house to the crown the scene\'s town answers to — getLocationHolder\'s realm holder (or its liege), else the realm its non-realm holder is sworn to (liegeOf).',
    ulTerms: ['Realm', 'Faction', 'Encounter'],
    mechanism: {
      kind: 'edge',
      symbols: ['sworn_to', 'faction_broker_fealty', 'brokerOath', 'swearBrokeredOath', 'brokeredBy', 'townLiegeOf', 'liegeFrom'],
      module: 'src/engine/crown/brokeredOath.ts',
    },
    writeSites: ['src/engine/encounterAftermath.ts', 'src/engine/crown/brokeredOath.ts', 'src/engine/crown.ts'],
    readSites: [
      'src/engine/crown/fealtySentences.ts',
      'src/components/Game/debug/EconomyDebugTab.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1944. crownBrokeredOath.test.ts drives applyEncounterAftermathReaction with $actor and $cast:warlord bound: the demand writes sworn_to warlord\'s company → the mortal\'s realm, coerced, forcedBy demand, brokeredBy the mortal, loyalty 0.35; no realm, an already-sworn company and a cooled-down pair write nothing and trace no_realm / may_not_swear / cooldown; a sworn realm hands the oath to its liege; the unification picks the best-standing present faction and never a rival. crown.test.ts passes unchanged. THR-2051 (2026-10-27): crownTributeOath.test.ts — a town a sworn temple order holds swears the actor\'s guild to that order\'s realm; a realm-held town swears to that realm; an unheld or unsworn-company town traces no_realm; a realm-only actor traces no_vassal; without liegeFrom the THR-1944 source is unchanged.',
    },
  },
  {
    id: 'crown-protected-holdings-to-war-aims',
    producerSystem: FACTIONS,
    consumerSystem: 'War, Armies & Battles',
    intent:
      'What a realm has promised to keep safe: its own settlements plus every settlement held by a faction sworn to it. War aims\' defence-first rule (THR-1933 S1, findThreatToDefend) reads this one helper, for the army\'s commander (THR-1974: its paying liege while the wage is fresh, so a liege-paid company defends its liege\'s and fellow vassals\' towns): an enemy army marching on any of these within 8 hexes of a liege\'s army turns that army to defend it. With it on main, the Crown chip tooltip says its armies ride to their defence (Law 45).',
    ulTerms: ['Realm'],
    mechanism: {
      kind: 'module-export',
      symbols: ['protectedHoldingsOf', 'vassalsOf', 'liegeOf'],
      module: 'src/engine/crown/crownView.ts',
    },
    writeSites: ['src/engine/crown.ts'],
    readSites: ['src/engine/crown/crownView.ts', 'src/components/Game/debug/EconomyDebugTab.tsx', 'src/debug-bridge.ts', 'src/engine/warAims/defence.ts'],
    verifiedLive: {
      date: '2026-10-16',
      evidence: 'THR-1932. crown.test.ts: with a guild and a realm sworn to faction_0, protectedHoldingsOf(faction_0) is its own town plus the sworn realm\'s town.',
    },
  },
  // THR-1974 — hiring a free company is the crown's bought oath; four general rules make an
  // oath carry an army. THR-1974 also extends the purse's PurseDay and the defence read: an
  // army its liege pays defends the liege's protected holdings (commanderFactionOf).
  {
    id: 'crown-liege-pays-vassal-wages',
    producerSystem: FACTIONS,
    consumerSystem: 'War, Armies & Battles',
    intent:
      'On pay day, after loyalty and before the fealty tax, the crown phase pays the upkeep of each vassal army the vassal\'s own purse left unpaid (its purseLastDay.armiesUnpaid), in id order, whole armies only, from the liege\'s purse above LIEGE_WAGE_RESERVE_DAYS of its own upkeep. A covered army is stamped paidThroughTick and liegePaidTick; the wage is written beside the purse verdict (armiesPaidByLiege, wagesFromLiege on the vassal, wagesToVassals on the liege), never over it. While the stamp is fresh (LIEGE_COMMAND_WINDOW_TICKS) commanderFactionOf answers the liege for every army-level enemy question (objective, re-aim, defence, siege and battle start) and supplyFactionsOf adds the liege\'s towns; the liege is always read from the live sworn_to edge. A gift is priced on oathValueOf (max of income and the upkeep fielded, or would raise), so a free company is never free. The liege\'s Means counts yesterday\'s wages. THR-2020: after the wages, a sworn non-realm vassal that keeps a standing army (keepsStandingArmy), fields none and is refused a raise by its purse alone (armyRefusal = purse) gets one paid by the liege: spawnArmy with liegePaid (stamped liegePaidTick before it aims), the liege charged ARMY_CREATION_GOLD_COST and holding that plus a first day above the same reserve, at most once per LIEGE_RAISE_MIN_GAP_DAYS (sworn_to.liegeRaisedTick; LIEGE_RAISE_ENABLED). THR-2026: every tick after unrest, the paymaster_guard phase (guardPaymasterTargets) re-aims a liege-paid army whose conquer target is on the liege\'s side (onPaymasterSide: held by the liege, or by a vassal sworn to it and not its enemy) instead of waiting for the daily re-aim; skipsReaim keeps a sieging, agenda or campaign army. All behind CROWN_WAGES_ENABLED.',
    ulTerms: ['Realm', 'Faction', 'Means'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['liegePaidTick', 'payingLiegeOf', 'commanderFactionOf', 'supplyFactionsOf', 'oathValueOf', 'wagesToVassals', 'armiesPaidByLiege', 'guardPaymasterTargets', 'onPaymasterSide'],
      module: 'src/engine/crown/wages.ts',
    },
    writeSites: ['src/engine/crown.ts'],
    readSites: [
      'src/engine/warAims/enemy.ts',
      'src/engine/warAims.ts',
      'src/engine/warAims/defence.ts',
      'src/engine/battleResolution.ts',
      'src/engine/siegeResolution.ts',
      'src/engine/armySpawning.ts',
      'src/engine/armySupply.ts',
      'src/engine/phases/armySupply.ts',
      'src/engine/factionPurse.ts',
      'src/engine/crown/eligibility.ts',
      'src/engine/crown/fealtySentences.ts',
      'src/engine/warAims/sheetView.ts',
      'src/components/Game/debug/EconomyDebugTab.tsx',
      'src/components/Game/debug/ArmiesTabContent.tsx',
      'src/debug-bridge.ts',
    ],
    verifiedLive: {
      date: '2026-10-24',
      evidence:
        'THR-1974. crownWages.test.ts drives the real runCrownPhase and runFactionPurse: a free company with an empty purse sworn to a realm keeps its host paid every day for 30 days, commanded by and fed from the liege; the reserve holds; whole armies in id order; the stamp lapses after one pay day and a broken oath ends the command at once; a realm vassal paying its own army keeps its own wars; the paid army never besieges its liege or its own hall town. crownWages.rollback.test.ts: switched off, the price is income and no wage is paid.',
    },
  },
  {
    id: 'faction-relations-to-army-war-aims',
    producerSystem: FACTIONS,
    consumerSystem: 'War, Armies & Battles',
    intent:
      'An army marches on and besieges only an enemy of its faction, never a town its faction keeps a hall or home in (THR-1922). isEnemyFaction reads hostile_to either way and relates_to with isRival, basis war or sentiment below RIVALRY_SENTIMENT_THRESHOLD; factionKeepsHallAt reads the faction homeLocationId, its located_at hall edges and faction-hall sublocations. selectArmyObjective filters on both; siege start (phaseBattleDetection) asks mayBesiege, which also lets an army besiege the town its own objective names. THR-1933 (war aims S1) moves the field-battle start (areHostile) onto isEnemyFaction too, and enemyArm adds a monster arm and an alliance override of the sentiment arm, both behind WAR_AIMS_ENABLED. THR-2047: the route-event toll trigger (phaseRouteEvents) asks isEnemyFaction of a lane\'s two endpoint controllers too; its old hostile_to-only test never fired, because generated factions keep their quarrels on relates_to.',
    ulTerms: ['Faction'],
    mechanism: {
      kind: 'module-export',
      symbols: ['isEnemyFaction', 'enemyArm', 'factionKeepsHallAt', 'mayBesiege'],
      module: 'src/engine/warAims/enemy.ts',
    },
    writeSites: ['src/engine/warAims/enemy.ts'],
    readSites: ['src/engine/armySpawning.ts', 'src/engine/battleResolution.ts', 'src/engine/notableAgendas.ts', 'src/engine/warAims/score.ts', 'src/engine/warAims/defence.ts', 'src/engine/phases/routeEvents.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence:
        'THR-1922. src/engine/warAims/__tests__/enemy.test.ts (13): the predicate on each edge arm; selectArmyObjective skips a no-quarrel holder and the own-hall town and marches on the rival; no enemy town holds at muster; siege start refuses the own-hall town and a no-quarrel holder, besieges an enemy and an objective town. Seed 42 medium, 600 ticks: 30 siege-ticks, 0 on an own-hall town, 0 on a non-enemy holder (baseline 397, of which 200 own-hall).',
    },
  },
  {
    id: 'faction-purse-prices-war-aims',
    producerSystem: ECONOMY,
    consumerSystem: 'War, Armies & Battles',
    intent:
      'An army marches on the enemy town worth most to its purse (THR-1933 S1). townValueFor composes the faction purse\'s own pure helpers — townTaxOf for the town, placeYieldOf for the town and each of its resource places, and an even share of each unheld resource location within WAR_AIM_FIELD_RADIUS_HEXES — never a second price; taxHolderOf names whose town it is. pickWarAim scores value × (1 + bonuses) ÷ (1 + hexes / WAR_AIM_HALF_VALUE_HEXES 10) over enemy towns the army has a march path to within WAR_AIM_MAX_REACH_HEXES (a supply line from the town is also required only while WAR_AIM_REQUIRE_SUPPLY_REACH is on — off since the plan kill criterion fired). With the purse off, prosperity ÷ 100 stands in and war.aim.value_fallback is traced.',
    ulTerms: ['Faction', 'Settlement'],
    mechanism: {
      kind: 'module-export',
      symbols: ['townValueFor', 'feedsLackingStaple', 'pickWarAim'],
      module: 'src/engine/warAims/townValue.ts',
    },
    writeSites: ['src/engine/warAims/townValue.ts'],
    readSites: ['src/engine/warAims/townValue.ts', 'src/engine/warAims/score.ts', 'src/engine/warAims/context.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1933. src/engine/warAims/__tests__/warAims.test.ts (16): townValueFor ranks a prosperous town above a poor one; pickWarAim marches on the richer farther enemy town over the nearer poor one, never a non-enemy holder, leaves out a town no march path reaches, and carries feeds_staple when the town bears a staple scarce in the attacker\'s towns. npm run measure:war-aims, seeds 42/99/7, 600 ticks: 12 picks, 0 on a non-enemy; 19 sieges, 0 on a non-enemy or own-hall town.',
    },
  },
  {
    id: 'regional-monopoly-pays-rent',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'A faction holds a regional monopoly on a good when, around an anchor place it holds, at least MONOPOLY_REGION_MIN_PLACES place-tier bearing places lie within MONOPOLY_REGION_RADIUS_HEXES and it holds MONOPOLY_CONTROL_FRACTION of them (THR-1955, war aims S2). phaseEconomicPower writes faction.regionalMonopolies ({ resourceId, anchorLocationId, share, placeIds, sinceTick }) and keeps faction.monopolies (resource ids) daily, chronicling "holds most of" lines de-duplicated by MONOPOLY_MIN_HOLD_DAYS. Readers: the purse\'s place yield pays MONOPOLY_SCARCITY_RENT on the held good (scarcityRentFor), the war-aim score\'s break/complete bonuses (monopolyAimFor), the embargo prerequisite, the Purse panel chip and the Trade lens monopoly line.',
    ulTerms: ['Faction', 'Settlement'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['regionalMonopolies', 'monopolies', 'scarcityRentFor', 'monopolyAimFor'],
    },
    writeSites: ['src/engine/phases/regionalMonopolies.ts'],
    readSites: [
      'src/engine/factionPurse/income.ts',
      'src/engine/warAims/townValue.ts',
      'src/engine/embargo.ts',
      'src/engine/views/lenses/tradeLens.ts',
    ],
    verifiedLive: {
      date: '2026-10-20',
      evidence: 'THR-1955. src/engine/__tests__/regionalMonopoly.test.ts (11): a 3-of-4 region holds at 0.75, a far place is another market, the record clears the day the share drops, a loss inside the hold window is traced not chronicled, rent multiplies the held good, the break and complete bonuses fire. npm run measure:monopolies, seeds 42/99/7: 4 / 8 / 9 regional monopolies at day 10.',
    },
  },
  {
    id: 'faction-embargo-starves-region',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'The embargo faction action (THR-1955, war aims S2): a regional monopoly holder writes one activeEmbargo record ({ targetFactionId, resourceId, anchorLocationId, untilTick }) on itself, against the enemy (isEnemyFaction) whose settlements in the region carry most of the good, for EMBARGO_DAYS. Nothing is written on towns or lanes: embargoedTownsOf / embargoedLanesOf derive them. phaseResourceStockTiers subtracts EMBARGO_BALANCE_CUT from each embargoed town\'s balance on the good (embargoCutsByLocation → deriveLocationStockTiers balanceCuts); the Trade lens draws the derived lanes red and dashed with the "Embargoed by …" hover line; one encounter_route_embargo seed goes on the busiest lane. phaseEconomicPower lifts it on expiry or when the monopoly is lost, chronicling embargo_lifted.',
    ulTerms: ['Faction', 'Settlement'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['activeEmbargo', 'embargoedTownsOf', 'embargoedLanesOf', 'embargoCutsByLocation'],
    },
    writeSites: ['src/engine/embargo.ts', 'src/engine/phases/regionalMonopolies.ts'],
    readSites: [
      'src/engine/phases/resourceStockTiers.ts',
      'src/engine/views/lenses/tradeLens.ts',
      'src/components/Game/debug/EconomyDebugTab.tsx',
    ],
    verifiedLive: {
      date: '2026-10-20',
      evidence: 'THR-1955. regionalMonopoly.test.ts: plan targets the enemy in the region, one record with derived towns and lanes and nothing on the town, the cut lowers the balance by EMBARGO_BALANCE_CUT, lifted on expiry (chronicle) and on monopoly loss (trace). npm run measure:monopolies: every embargo on seeds 42/99/7 left an embargo_laid line and a stock change in the target region (5 of 5 in 132-tick runs; 8 of 8 over 60 days on seed 42).',
    },
  },
  {
    id: 'founded-town-has-ruler-and-founder',
    producerSystem: AMBITIONS,
    consumerSystem: FACTIONS,
    intent:
      'A town a mortal founds through the create × location undertaking (THR-1937 S1) stands on free ground (findUnclaimedSite from the cell\'s site; none → nothing founded, the no_ground completion line, and the site stamped foundingNoGroundTick; the cell\'s create eligibility hook, foundTownSiteRefusal, refuses a built-up neighbourhood or a stamped site at proposal) and gets a ruler and a founder: settleFoundedTown writes a controls edge (role strategic, influence FOUNDED_TOWN_RULER_INFLUENCE, via founded, rulerReason) from the founder\'s town-holding faction with the highest getDerivedMembershipRank (ties to a realm, then the lower id; none → the founder) and grants the founder the town as a freehold through grantHolding. Readers: the faction purse taxes the town through controls (taxHolderOf), holding income pays the freehold, the place page\'s Founded by line reads the constructed_by edge, __DEBUG.getFoundingRecord reads both.',
    ulTerms: ['Settlement', 'Freehold', 'Faction'],
    mechanism: {
      kind: 'edge',
      symbols: ['controls', 'owns', 'constructed_by', 'settleFoundedTown', 'pickFoundedTownRuler', 'readFoundingRecord'],
      module: 'src/engine/undertakingEconomy.ts',
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts'],
    readSites: [
      'src/engine/factionPurse/income.ts',
      'src/engine/holdingIncome.ts',
      'src/engine/views/subjects/placeRows.ts',
    ],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1937. src/engine/__tests__/undertakingEconomy.test.ts: the founded hamlet never shares a hex with its site and nothing is founded when the neighbourhood is full; the higher-rank town-holding faction rules, a tie goes to the realm then the lower id, a lone founder rules; the ruler\'s controls and the founder\'s owns are written and computePurseIncome lists the town under the ruler\'s taxHolderOf; the place row reads Founded by with the founder linked.',
    },
  },
  {
    id: 'founded-lane-tolled-by-founder',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      'A lane a mortal opens through the create × route undertaking (THR-1937 S1) is tolled by its founder: settleFoundedLane stamps controlledBy and taxRate (TRADE_ROUTE_DEFAULT_TAX_RATE) on the trades_with edge; who founded it is the constructed_by edge from the lane\'s identity node (written by mintRouteIdentity, or here when absent), and the founder holds the Route through grantHolding (an owns edge to the identity node, the shape a seize leaves), so control:claim refuses a rival. Holding income pays a mortal toll holder through controlledBy; the economic chronicle finds identity nodes minted this tick whose lane its founder tolls (foundedLanesThisTick) and writes trade_route_established with both ends named, goods falling back to "goods"; __DEBUG.getLaneHolders and the Economy tab\'s held-lanes table read both.',
    ulTerms: ['Route', 'Freehold'],
    mechanism: {
      kind: 'edge',
      symbols: ['trades_with', 'controlledBy', 'constructed_by', 'owns', 'settleFoundedLane', 'foundedLanesThisTick', 'readLaneHolders'],
      module: 'src/engine/undertakingEconomy.ts',
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts'],
    readSites: [
      'src/engine/holdingIncome.ts',
      'src/engine/phaseEconomicChronicle.ts',
      'src/components/Game/debug/EconomyDebugTab.tsx',
    ],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1937. undertakingEconomy.test.ts: after create × route the edge carries controlledBy = founder and taxRate 0.1, the identity node has constructed_by → founder and owns ← founder (a rival\'s control:claim is refused), collectHoldingPayments pays the founder a route_control toll, phaseEconomicChronicle writes a trade_route_established line naming both towns, and the line drops when either end is unnamed.',
    },
  },
  {
    id: 'founded-guild-earns-guild-work',
    producerSystem: AMBITIONS,
    consumerSystem: FACTIONS,
    intent:
      'A guild a mortal founds through the create × faction undertaking (THR-1937 S1) leans the way its founder does: the cell passes foundedGuildReachProfile (the founder\'s FOUNDED_GUILD_REACH_COUNT leading Reaches, domainCapabilities / 100) into foundFaction, and settleFoundedGuild writes guildType from FOUNDED_GUILD_TYPE_BY_REACH (leading Reach, else the second, else none) and opens the purse with what the founding cost through applyTreasuryDelta (0 while MEANS_CELL_COST has no create×faction row or costs are off). The faction purse\'s guild work reads guildType (affinityOf) and pays a founded guild like any town guild.',
    ulTerms: ['Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['guildType', 'reachProfile', 'wealth', 'settleFoundedGuild', 'FOUNDED_GUILD_TYPE_BY_REACH'],
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts'],
    readSites: ['src/engine/factionPurse/income.ts'],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1937. undertakingEconomy.test.ts: every Reach has a FOUNDED_GUILD_TYPE_BY_REACH row and every calling is a GUILD_PLACE_AFFINITY row; a gold-led founder\'s guild is merchants with a gold/stone reach profile, opens at 0, and computePurseIncome pays it guild work in a town with a market district.',
    },
  },
  {
    id: 'mortal-raised-building-from-town-chooser',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      'A building a mortal raises through the create × place undertaking (THR-1966, undertakings S2) is the town\'s own next building. The settlement economy\'s day writes its chooser\'s pick on the settlement (economyNextBuilding) while a slot is free, and removes it when the slots fill or the town raises it. The cell\'s eligibility refuses a settlement with no pick (no_building_slot); the lifecycle stores the pick on the project as plannedBuildingId at start and passes it back as params at completion, where pickRaisedBuilding re-checks it (still not standing, a slot free) or takes the current pick (repicked), else nothing is raised (no_room). The Place is createSublocation\'s, stamped by markMortalBuilding (isBuilding, buildingId, builtTick) and held by the builder through grantHolding; the settlement economy then counts it as a building. Pack Place types map onto the table through LEGACY_PLACE_TYPE_TO_BUILDING. A settlement the economy has not run on (no economyLastDay) raises as before.',
    ulTerms: ['Freehold'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['economyNextBuilding', 'plannedBuildingId', 'isBuilding', 'buildingId', 'nextBuildingFor', 'pickRaisedBuilding', 'settleRaisedBuilding', 'LEGACY_PLACE_TYPE_TO_BUILDING'],
    },
    writeSites: ['src/engine/phases/settlementEconomy.ts', 'src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts', 'src/engine/strategicActionLifecycle.ts'],
    readSites: ['src/engine/settlementEconomy/building.ts', 'src/engine/settlementEconomy/describe.ts', 'src/engine/views/connections.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence: 'THR-1966. undertakingEconomyS2.test.ts: on grassland, temperate forest and hills the raised building is the chooser\'s pick (and not the same building on all three), the builder holds it and the card reads "built by Kael Thornweaver"; full slots are refused and a work under way raises nothing with the no_room line; a planned building that still qualifies is raised; a lost mortal-raised building keeps its Place and freehold; the legacy table is complete and a pack warehouse becomes the storehouse.',
    },
  },
  {
    id: 'founding-patron-pays-from-faction-purse',
    producerSystem: FACTIONS,
    consumerSystem: AMBITIONS,
    intent:
      'A founding the mortal cannot pay for is paid by their faction (THR-2008, decided on THR-2006) — read only while founding costs are on (MEANS_CELL_COST_ENABLED, off today) and FOUNDING_PATRON_ENABLED. The patron is the founder\'s highest-ranked purse faction (getDerivedMembershipRank over member_of, tie by faction id) whose treasury (wealth) covers the cost. The decision board keeps a costed cell the founder cannot afford when a patron exists (isFoundingUnaffordable); chargeFoundingCost charges the patron\'s treasury the whole cost through applyTreasuryDelta and the founder nothing, tracing economy.founding.patron. No patron at charge time charges nobody (fail-soft).',
    ulTerms: ['Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'findFoundingPatron', 'isFoundingUnaffordable', 'chargeFoundingPatron', 'FOUNDING_PATRON_ENABLED'],
    },
    writeSites: ['src/engine/foundingPatron.ts', 'src/engine/strategicActionLifecycle.ts'],
    readSites: ['src/engine/decisionBoard.ts', 'src/engine/foundingPatron.ts'],
    verifiedLive: {
      date: '2026-10-24',
      evidence: 'THR-2008. foundingPatron.test.ts (costs mocked on): the pick takes the higher rank, skips a treasury below cost, ties by id; the board keeps the cell with a patron and drops it without one or with the rule off; the charge moves the cost from the patron\'s treasury, never the founder\'s, and emits economy.founding.patron; no patron charges nobody. npm run measure:founding-starvation measures the patron arm on seeds 42, 7 and 99.',
    },
  },
  // ── THR-2042 — a faction's commission pays the member who takes it up ────────────
  {
    id: 'commission-pays-member',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'The first faction → mortal coin write (THR-2042). Commission Quest holds COMMISSION_QUEST_COST on its faction_quest posting as escrow (status open). When a mortal who makes choices (isAutonomousDecisionActor) completes a faction encounter, processFactionEncounterReputation returns the faction it credited and executeStepResult calls takeUpCommission: the oldest open posting is taken only if applyMeansShift(COMMISSION_MEANS_PAY, reason commission) lands — then the posting reads taken, escrow moves to escrowPaid, a took_up edge (agent → posting) records the taker, and the aftermath carries one economy change ending "— a commission their faction paid for." (COMMISSION_CAUSE_LINE, the same phrase describeWealthSource shows on the sheet). Unseen members (faction member work) never take one. Switch: FACTION_COMMISSIONS_ENABLED.',
    ulTerms: ['Means', 'Faction'],
    mechanism: {
      kind: 'edge',
      symbols: ['took_up', 'takeUpCommission', 'openCommissionsOf', 'COMMISSION_MEANS_PAY', 'COMMISSION_CAUSE_LINE', 'FACTION_COMMISSIONS_ENABLED'],
      module: 'src/engine/factionCommissions.ts',
    },
    writeSites: ['src/engine/factionCommissions.ts', 'src/engine/phaseFactionActions.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/mortalMeans.ts', 'src/debug-bridge.ts'],
    verifiedLive: {
      date: '2026-10-26',
      evidence: 'THR-2042. factionCommissions.test.ts: a decider member takes the oldest open posting (Means +COMMISSION_MEANS_PAY, posting taken, one took_up edge passing EDGE_SCHEMA); a non-decider, a stranger, an expired posting and a Magnate at 100 take nothing and leave it open. factionCommissionsResolution.test.ts: a completed encounter through executeStepResult carries one economy change ending "— a commission their faction paid for."; a failed or unfinished one carries none. npm run census:commissions (medium, 360 ticks): taken 4 / 8 / 10 on seeds 42 / 99 / 7.',
    },
  },
  {
    id: 'lapsed-commission-refunds-purse',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'A commission nobody takes before its expiryTick lapses (THR-2042): lapseCommissions runs every tick in phaseFactionActions, marks the posting lapsed and returns its escrow to the posting faction\'s wealth through applyTreasuryDelta (escrowRefunded on the posting), tracing economy.commission (lapsed). A posting whose faction is gone lapses with nothing refunded. Read by the purse\'s own readWealth (the next pay day, the action gates).',
    ulTerms: ['Means', 'Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['lapseCommissions', 'escrow', 'escrowRefunded', 'applyTreasuryDelta'],
      module: 'src/engine/factionCommissions.ts',
    },
    writeSites: ['src/engine/factionCommissions.ts'],
    readSites: ['src/engine/factionPurse.ts', 'src/engine/phaseFactionActions.ts'],
    verifiedLive: {
      date: '2026-10-26',
      evidence: 'THR-2042. factionCommissions.test.ts: a lapsed posting refunds escrow to the purse exactly once, a taken one never lapses, a pre-THR-2042 posting refunds 0. npm run census:commissions: on seeds 42 / 99 / 7 escrow posted = paid + refunded + still held (250 = 20 + 230 + 0; 210 = 40 + 160 + 10; 330 = 50 + 265 + 15).',
    },
  },
  // ── THR-2072 — a bounty is collected in a duel ───────────────────────────────────
  {
    id: 'bounty-licenses-duel',
    producerSystem: FACTIONS,
    consumerSystem: ENCOUNTERS,
    intent:
      'An open bounty licenses a duel (THR-2072). Issue Bounty posts a bounty event node (eventType bounty, status active, escrow BOUNTY_REWARD) on an individual mortal the faction holds hostile_to. runGrudgeDuels, for a co-located pair with no injury grudge, checks huntableBounty both ways: a member of the issuing faction may come for the target, rolling bountyDuelChance(hunter courage) on its own stream (BOUNTY_DUEL_STREAM_SALT), under the grudge trigger\'s busy, cooldown and never-duellist rules. A hit spawns fight.duel.bounty with the hunter as actor, or fight.duel.bounty_defence when only the hunted is threaded. Traced fight.trigger source bounty. Switch: FACTION_BOUNTIES_ENABLED.',
    ulTerms: ['Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['huntableBounty', 'indexOpenBounties', 'bountyDuelChance', 'fight.duel.bounty', 'fight.duel.bounty_defence', 'FACTION_BOUNTIES_ENABLED'],
      module: 'src/engine/fights/grudgeDuelTrigger.ts',
    },
    writeSites: ['src/engine/phaseFactionActions.ts', 'src/engine/factionBounties.ts'],
    readSites: ['src/engine/fights/grudgeDuelTrigger.ts'],
    verifiedLive: {
      date: '2026-10-27',
      evidence: 'THR-2072. factionBounties.test.ts: a member co-located with the target spawns fight.duel.bounty (forced roll) with the hunter as actor; the hunted acts in fight.duel.bounty_defence when only they are threaded; a non-member, the target alone, a dead target and a cooling pair never spawn; a pair with an injury grudge rolls the grudge only. npm run census:bounties (medium, 360 ticks): 22 / 11 / 25 bounty duels a month on seeds 42 / 99 / 7.',
    },
  },
  {
    id: 'bounty-pays-collector',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'A bounty pays the hunter who collects it (THR-2072). bountyCollectBranch (a FIGHT_END_BRANCHES entry after fighterEndingBranch) acts on the two bounty duels: when the target\'s face is yielded_to_mortal, spared, mauled or slain and the winner can hunt an open bounty on them, collectBounty marks it collected, moves escrow to escrowPaid, writes one collected edge (hunter → bounty), raises a decider hunter\'s Means by BOUNTY_MEANS_PAY (reason bounty, BOUNTY_CAUSE_LINE on the sheet), lifts hunted when no open bounty is left, and emits one notable chronicle line (BOUNTY_CHRONICLE_LINE). An unseen hunter collects with no Means. Traced economy.bounty (collected).',
    ulTerms: ['Means', 'Faction'],
    mechanism: {
      kind: 'edge',
      symbols: ['collected', 'collectBounty', 'bountyCollectBranch', 'BOUNTY_MEANS_PAY', 'BOUNTY_CAUSE_LINE'],
      module: 'src/engine/factionBounties.ts',
    },
    writeSites: ['src/engine/factionBounties.ts', 'src/engine/fights/bountyCollect.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/views/subjects/personRows.ts', 'src/debug-bridge.ts'],
    verifiedLive: {
      date: '2026-10-27',
      evidence: 'THR-2072. factionBounties.test.ts: a yielded, spared, mauled or slain target is collected once, with one collected edge passing EDGE_SCHEMA, a decider hunter\'s Means +BOUNTY_MEANS_PAY, an unseen hunter\'s none, and hunted lifted; a target who wins, flees or breaks off leaves it open. npm run census:bounties: collected 7 / 3 / 4 on seeds 42 / 99 / 7.',
    },
  },
  {
    id: 'lapsed-bounty-refunds-purse',
    producerSystem: FACTIONS,
    consumerSystem: ECONOMY,
    intent:
      'A bounty nobody collects pays back (THR-2072): closeBounties runs every tick in phaseFactionActions, right after lapseCommissions. An active bounty past its expiryTick, or whose target is gone or is not an individual mortal, is marked lapsed and its escrow returns to the issuing faction\'s wealth through applyTreasuryDelta (escrowRefunded on the bounty); hunted is lifted when no open bounty is left. A bounty whose faction is gone lapses with nothing refunded. Traced economy.bounty (lapsed). Read by the purse\'s own readWealth.',
    ulTerms: ['Faction'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['closeBounties', 'escrow', 'escrowRefunded', 'applyTreasuryDelta', 'liftHuntedIfClear'],
      module: 'src/engine/factionBounties.ts',
    },
    writeSites: ['src/engine/factionBounties.ts'],
    readSites: ['src/engine/factionPurse.ts', 'src/engine/phaseFactionActions.ts'],
    verifiedLive: {
      date: '2026-10-27',
      evidence: 'THR-2072. factionBounties.test.ts: a lapse refunds escrow once and lifts hunted; a dead target lapses at once (reason target_gone); a pre-THR-2072 bounty refunds 0. npm run census:bounties: escrow posted = paid + refunded + still held on every seed (570 = 70 + 430 + 70; 330 = 30 + 260 + 40; 540 = 40 + 450 + 50).',
    },
  },
  {
    id: 'trade-run-pays-means',
    producerSystem: AMBITIONS,
    consumerSystem: ECONOMY,
    intent:
      'A trade run — the use × route undertaking (THR-1967, undertakings S3) — trades on the lane its Route names (conductTradeOnLane: volume + 1, lastTraded; never a lane picked from where the trader stands, which found no route whenever the trader was away from the lane\'s ends) and pays the trader on that lane: min(TRADE_RUN_PAY_MAX, TRADE_RUN_PAY_BASE + TRADE_RUN_PAY_PER_UNIT × carriedPerDay) Means (carriedPerDay is the per-lane figure of the settlement economy, THR-1923; nothing writes it yet, so every run pays the base until that build lands) through applyMeansShift → bankWealth with reason trade_success, at most once per trader per TRADE_RUN_PAY_COOLDOWN_TICKS (the trader\'s lastTradeRunPaidTick). The person sheet\'s Means tooltip reads the reason; the want (MEANS_EARNING_CELLS) already counts the cell as paying work.',
    ulTerms: ['Means', 'Route'],
    mechanism: {
      kind: 'node-prop',
      symbols: ['wealth', 'lastWealthReason', 'lastTradeRunPaidTick', 'payTradeRun', 'conductTradeOnLane'],
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts', 'src/engine/tradeRouteOps.ts'],
    readSites: ['src/engine/agentDetail.ts', 'src/engine/mortalMeans.ts'],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1967. undertakingEconomyS3.test.ts: a run pays the base, a second run inside the day pays nothing, the next day pays again (reason trade_success); a trader standing away from both ends still trades the named lane and is paid; the per-unit term is unit-tested against a hand-set carriedPerDay only (no writer before THR-1923). measure:founding-starvation seed 42: one paid run in 600 ticks where every run failed "no route at anchor" before.',
    },
  },
  {
    id: 'ambitions-read-means-lanes-buildings',
    producerSystem: ECONOMY,
    consumerSystem: AMBITIONS,
    intent:
      'Four ambitions are met by the undertakings that serve them (THR-1967): Dominate Regional Trade adds agent_holds_lanes (DOMINATE_TRADE_LANES_MIN lanes tolled via controlledBy, founded via the Route node\'s constructed_by, or held via owns on the Route node; a decayed edge no longer counts) and agent_means_at_least (DOMINATE_TRADE_MEANS_TIER) and completes on DOMINATE_TRADE_COMPLETION (3 of 5); Found Something New asks for a settlement-tier town with a constructed_by edge back to the holder (agent_controls_location, foundedBySelf); Rebuild from Ashes for a settlement-tier town of any size; Protect the Home for city-walls in the home settlement (agent_home_has_place: residence origin, else position, climbed to a settlement).',
    ulTerms: ['Ambition', 'Means', 'Route', 'Freehold'],
    mechanism: {
      kind: 'edge',
      symbols: ['agent_holds_lanes', 'agent_means_at_least', 'agent_home_has_place', 'agent_controls_location', 'heldLaneIds', 'constructed_by', 'owns', 'controlledBy'],
    },
    writeSites: ['src/data/undertaking-objects.ts', 'src/engine/undertakingEconomy.ts'],
    readSites: ['src/engine/graphConditions.ts', 'src/data/ambition-templates.ts'],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1967. undertakingEconomyS3.test.ts: a mortal who founds a town meets found_seat while a merely held town does not (it still meets rebuild_ground); two opened lanes plus Wealthy meet trade_lanes and trade_means; walls in another town do not meet protect_ward, walls at home do; the estate, camp and castle shapes are gone.',
    },
  },
  {
    id: 'regional-monopoly-meets-resource-acquisition',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'A faction whose active ambition is resource_acquisition and that holds any regionalMonopolies entry (war aims S2\'s record) has met it (isFactionAmbitionMet, THR-1967). phaseFactionAmbitions closes it the way an abandonment does (the ambition node and its pursues edges go, trace undertaking.economy.ambition_met) and the next pick is defensive_consolidation, skipping the weighted draw, so the holder guards what it won.',
    ulTerms: ['Faction'],
    mechanism: { kind: 'node-prop', symbols: ['regionalMonopolies', 'ambitionType', 'isFactionAmbitionMet'] },
    writeSites: ['src/engine/phases/regionalMonopolies.ts'],
    readSites: ['src/engine/factionAmbitions.ts', 'src/engine/undertakingEconomy.ts'],
    verifiedLive: {
      date: '2026-10-21',
      evidence: 'THR-1967. undertakingEconomyS3.test.ts: a resource_acquisition faction with a regional monopoly switches to defensive_consolidation on its next review; without one it keeps pursuing; no other ambition type reads as met.',
    },
  },
  {
    id: 'war-aim-targets-faction-ambitions',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: FACTIONS,
    intent:
      'A territorial_expansion or revenge ambition takes its army\'s conquer target as its targetNodeId (THR-1933 S1), written at the raise (aimNewArmy) and on every daily re-aim that changes it (reaimArmies). The existing abandon check in phaseFactionAmbitions reads it. A revenge army scores the towns of the faction it holds its grievance against ×WAR_AIM_REVENGE_FOCUS. Campaign ambitions (compositionId) keep their declared target.',
    ulTerms: ['Faction'],
    mechanism: { kind: 'node-prop', symbols: ['targetNodeId'] },
    writeSites: ['src/engine/warAims.ts'],
    readSites: ['src/engine/factionAmbitions.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1933. warAims.test.ts: aimNewArmy writes the conquer target onto a territorial_expansion ambition the army pursues; grievanceFactionOf picks the enemy with the worst relates_to sentiment.',
    },
  },
  {
    id: 'crown-outline-to-political-map',
    producerSystem: FACTIONS,
    consumerSystem: WORLDGEN,
    intent:
      'The realm projection carries crownOf (sworn realm → its Crown), derived from sworn_to on every rebuild; the fingerprint includes the sworn_to pairs so an oath made or broken without a structural bump is traced. BorderMesh draws one outer line, in the Crown\'s ink, around the union of a Crown\'s hexes and its sworn realms\' (a guild-only Crown draws none), and the Held-by line adds "which owes fealty to <liege>, a Crown".',
    ulTerms: ['Realm'],
    mechanism: {
      kind: 'module-export',
      symbols: ['buildCrownOf', 'crownHexes', 'outlinedCrowns'],
      module: 'src/engine/crown/crownView.ts',
    },
    writeSites: ['src/engine/realmProjection.ts'],
    readSites: ['src/components/HexMapV2/scene/BorderMesh.ts', 'src/components/shared/HeldByLine.tsx'],
    verifiedLive: {
      date: '2026-10-16',
      evidence: 'THR-1932. crown.test.ts: buildRealmProjection on a graph with a realm sworn to faction_0 returns crownOf {faction_1 → faction_0}, crownHexes is the union of both realms\' hexes, and the controls fingerprint changes when the oath is written.',
    },
  },
  {
    id: 'conquest-records-previous-holder',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: FACTIONS,
    intent:
      'When a realm takes a town by conquest, the moved controls edge carries takenFrom (the previous holder\'s id) beside via: conquest and establishedTick. The crown reads it twice: a town taken within OATH_COERCE_WINDOW_DAYS forces the loser\'s oath, and a vassal that loses a town while sworn loses LOYALTY_FAIL_DEFENCE loyalty (holding_lost).',
    ulTerms: ['Realm', 'Location'],
    mechanism: {
      kind: 'edge-prop',
      symbols: ['takenFrom'],
      module: 'src/engine/battleAftermath.ts',
    },
    writeSites: ['src/engine/battleAftermath.ts'],
    readSites: ['src/engine/crown.ts'],
    verifiedLive: {
      date: '2026-10-16',
      evidence: 'THR-1932. crown.test.ts: a controls edge with via conquest, takenFrom faction_1 and establishedTick 100 puts faction_1 in faction_0\'s coerce pool through tick 160 and out of it at tick 161.',
    },
  },
  {
    id: 'faction-purse-schism-strain',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'A faction that has been Destitute for PURSE_SCHISM_GRACE_DAYS feels it at a schism: decideSchismOutcome adds SCHISM_WEIGHT_PURSE × purseStrain to split pressure. Bounded — alone it never splits a faction (the outcome is still the seeded draw against splitPressure); it tips one already strained.',
    ulTerms: ['Means'],
    mechanism: {
      kind: 'function',
      symbols: ['computePurseStrain', 'SCHISM_WEIGHT_PURSE', 'readMeansBand', 'readPurseDay'],
      module: 'src/engine/factionTopology.ts',
    },
    writeSites: ['src/engine/factionPurse.ts'],
    readSites: ['src/engine/factionTopology.ts', 'src/engine/phaseSchismResolution.ts'],
    verifiedLive: {
      date: '2026-10-16',
      evidence:
        'THR-1931. factionPurse.test.ts › the schism strain: computePurseStrain is 0 one day short of the grace, 1 at it, and 0 for a solvent faction.',
    },
  },
  // ── THR-1923 — the settlement economy ─────────────────────────────────
  {
    id: 'settlement-economy-writes-resource-balance',
    producerSystem: ECONOMY,
    consumerSystem: ECONOMY,
    intent:
      'The settlement economy (THR-1923) writes each settlement\'s resourceBalance once a day from its own foodBalance and buildBalance (food weighted twice), instead of the stock-tier phase deriving it from deposit quantity. phaseProsperity reads it unchanged, so prosperity stays the one scalar downstream systems read.',
    ulTerms: ['Settlement'],
    mechanism: { kind: 'node-prop', symbols: ['resourceBalance'] },
    writeSites: ['src/engine/phases/settlementEconomy.ts'],
    readSites: ['src/engine/phaseProsperity.ts', 'src/engine/resourceEconomy.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.heavy.test.ts runs 150 days of real ticks on seeds 42 / 99 with prosperity reading the economy-written balance; phases/resourceStockTiers.ts leaves resourceBalance alone on a settlement carrying foodBalance.',
    },
  },
  {
    id: 'settlement-economy-drives-tier',
    producerSystem: ECONOMY,
    consumerSystem: ECONOMY,
    intent:
      'The settlement economy writes targetTier (population plus seat: a city needs a seat that pulls, a capital a realm\'s seat). With SETTLEMENT_ECONOMY_DRIVES_TIER, phaseSettlementPromotion moves the subtype one step toward it after SETTLEMENT_PROMOTION_SUSTAIN_TICKS, a capital included; the prosperity trigger is the fallback.',
    ulTerms: ['Settlement', 'Faction'],
    mechanism: { kind: 'node-prop', symbols: ['targetTier'] },
    writeSites: ['src/engine/phases/settlementEconomy.ts'],
    readSites: ['src/engine/phaseSettlementPromotion.ts', 'src/engine/settlementEconomy/describe.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.test.ts › a capital that loses its realm seat drops a tier: targetTier leaves capital the day the seat role goes, and the promotion phase steps the subtype to city within the sustain window.',
    },
  },
  {
    id: 'settlement-economy-raises-buildings',
    producerSystem: ECONOMY,
    consumerSystem: WORLDGEN,
    intent:
      'The settlement economy raises buildings as Places (isBuilding, buildingId, a contains edge) from spare timber and stone, adopting a standing Place of the type rather than duplicating it, and loses them after IDLE_DAYS_TO_LOSE idle days. The Inspector Connections fact and the tooltip router read the flag. A held town that rises loses its costliest building (THR-2033): rising.ts reads the buildings through readBuildings and sacks one through loseBuilding.',
    ulTerms: ['Settlement', 'Location'],
    mechanism: { kind: 'node-prop', symbols: ['IS_BUILDING_PROP', 'buildingFact'] },
    writeSites: ['src/engine/settlementEconomy/building.ts'],
    readSites: ['src/engine/settlementEconomy/describe.ts', 'src/engine/views/connections.ts', 'src/engine/unrestPressure/rising.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.test.ts › a settlement raises buildings into its slots and its building Places say "built by the town".',
    },
  },
  {
    id: 'surplus-route-carries',
    producerSystem: ECONOMY,
    consumerSystem: ECONOMY,
    intent:
      'A surplus with nowhere to go opens a trades_with edge stamped establishedBy \'surplus\' with carries and carriedPerDay; carrying sets lastTraded. The route ends after ROUTE_DIE_DAYS dry days. The undertakings trade run (THR-1967) and the purse read carriedPerDay.',
    ulTerms: ['Settlement'],
    mechanism: { kind: 'edge-prop', symbols: ['carriedPerDay'] },
    writeSites: ['src/engine/settlementEconomy/surplusRoutes.ts', 'src/engine/phases/settlementEconomy.ts'],
    readSites: ['src/engine/undertakingEconomy.ts', 'src/engine/settlementEconomy/describe.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.test.ts › surplus routes: a town with lasting food surplus opens a route to a seat, carries daily (lastTraded and carriedPerDay set) and the route ends ROUTE_DIE_DAYS after its fields fail.',
    },
  },
  {
    id: 'building-trait-grant',
    producerSystem: ECONOMY,
    consumerSystem: 'Effects & Conditions',
    intent:
      'A standing building gives its settlement a location trait (Iron Town, Walled …), and the land and market give Breadbasket and Market Town: fourteen rules in phaseLocationTraits read the buildings and the economy props. Each trait carries a small step term and a pool row.',
    ulTerms: ['Settlement', 'Trait'],
    mechanism: { kind: 'function', symbols: ['readBuildings'] },
    writeSites: ['src/engine/settlementEconomy/building.ts'],
    readSites: ['src/engine/phaseLocationTraits.ts', 'src/engine/settlementEconomy/measures.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. phaseLocationTraits.test.ts › every minted id is a location condition with a reader (the fourteen included); settlementEconomy.test.ts › every economic trait is a seeded location condition.',
    },
  },
  {
    id: 'happiness-term-into-unrest',
    producerSystem: ECONOMY,
    consumerSystem: ECONOMY,
    intent:
      'The settlement economy writes economyContentment daily: -UNREST_FROM_HAPPINESS × happiness (buildings, a route, crowding; hunger left out, it is its own input), bounded ±UNREST_HAPPINESS_MAX. The unrest target reads it as its contentment input (THR-1934\'s switch).',
    ulTerms: ['Settlement', 'Unrest'],
    mechanism: { kind: 'node-prop', symbols: ['economyContentment'] },
    writeSites: ['src/engine/phases/settlementEconomy.ts'],
    readSites: ['src/engine/unrestPressure/inputs.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.test.ts › the unrest target reads the economy: contentment is economyContentment when present, else the prosperity relief.',
    },
  },
  {
    id: 'god-verb-land-shock',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: ECONOMY,
    intent:
      'Blight, Bless the Harvest, Sour Mine and Reveal Vein each append a landShocks record on the target settlement\'s best food or stone hex, fading over SHOCK_DAYS; their existing writes stand. The phase\'s land yields, the cast receipt\'s land line and the livelihood line read it.',
    ulTerms: ['Settlement'],
    mechanism: { kind: 'node-prop', symbols: ['appendLandShock', 'readLandShocks'] },
    writeSites: ['src/engine/graphOpExecutor.ts'],
    readSites: ['src/engine/phases/settlementEconomy.ts', 'src/engine/castEconomyReceipt.ts', 'src/engine/settlementEconomy/describe.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. settlementEconomy.test.ts › god verbs lay a land shock the receipt names: one record per verb, the receipt row titled per verb in the same diff, Blight lowers the best food hex the next day.',
    },
  },
  {
    id: 'siege-cuts-settlement-land',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: ECONOMY,
    intent:
      'While a siege actor names a settlement (battleState.battleType siege, settlementId), every owned hex but the centre yields SHOCK_SIEGE_FACTOR. Read daily, never stored: the yield returns the day the siege node goes. War\'s code is unchanged.',
    ulTerms: ['Settlement'],
    mechanism: { kind: 'node-prop', symbols: ['battleState'] },
    writeSites: ['src/engine/siegeResolution.ts'],
    readSites: ['src/engine/settlementEconomy/shocks.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. The phase traces settlement_land_shock with source siege on the first and last siege day; settlementEconomy/shocks.ts besiegedSettlementIds is the same scan the unrest phase runs.',
    },
  },
  {
    id: 'food-balance-sets-famine-tier',
    producerSystem: ECONOMY,
    consumerSystem: ECONOMY,
    intent:
      'On a settlement the economy has reached, its foodBalance sets the stock tier of every food staple (grain, grazing, fish, water), so a fed town reads adequate and a starving one scarce; the scarcity arcs and the livelihood tug read the tier. The unrest hunger counter reads foodStore / foodBalance directly.',
    ulTerms: ['Settlement'],
    mechanism: { kind: 'node-prop', symbols: ['foodBalance'] },
    writeSites: ['src/engine/phases/settlementEconomy.ts'],
    readSites: ['src/engine/phases/resourceStockTiers.ts', 'src/engine/unrestPressure/hunger.ts'],
    verifiedLive: {
      date: '2026-10-25',
      evidence:
        'THR-1923. The stock-tier phase derives the food staples from tierFromBalance(foodBalance) when the settlement carries one; hunger.ts reads foodStore and foodBalance (THR-1934, built against this plan).',
    },
  },
  // ── THR-1934 S1 — unrest as pressure ──────────────────────────────────
  {
    id: 'unrest-pressure-inputs',
    producerSystem: ECONOMY,
    consumerSystem: AMBITIONS,
    intent:
      'Unrest is pressure toward a daily target (THR-1934 S1). The unrest phase writes each settlement\'s unrestTarget, its six unrestInputs (hunger, poverty, siege, sickness, deathSite, contentment) and hungerDays; a Restless town\'s leaver takes up Flee the Ravaged Land when hunger is the largest input, and the place page\'s Fortunes sentence names the band and its largest input. The god\'s stake (THR-1935) reads the same props later.',
    ulTerms: ['Settlement', 'Unrest', 'Ambition'],
    mechanism: { kind: 'node-prop', symbols: ['unrestInputs', 'hungerDays', 'unrestTarget'] },
    writeSites: ['src/engine/unrestPressure.ts'],
    readSites: ['src/engine/unrestPressure.ts', 'src/data/fortunes-prose.ts', 'src/engine/unrestPressure/describe.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence:
        'THR-1934. src/engine/__tests__/unrestPressure.test.ts (17): each term\'s rule and cap; one scarce staple reaches Restless within 10 days and falls below it within 10 once adequate; the leaver takes up Flee when hunger drives the town; the Fortunes sentences. npm run measure:unrest (600 ticks, medium): 99 / 96 / 43 leaves on seeds 42 / 99 / 7, Flee minted 21 / 22 / 4.',
    },
  },
  {
    id: 'siege-state-raises-unrest',
    producerSystem: 'War, Armies & Battles',
    consumerSystem: ECONOMY,
    intent:
      'A siege raises its town\'s unrest (THR-1934 S1). The unrest phase scans siege actors once a day (battleState.battleType siege, by settlementId), stamps lastSiegeSeenTick on each besieged town and adds SIEGE_PRESSURE 30 to its target while besieged and for SIEGE_LINGER_DAYS 5 after. No war code is edited.',
    ulTerms: ['Settlement', 'Unrest'],
    mechanism: { kind: 'node-prop', symbols: ['battleState', 'lastSiegeSeenTick'] },
    writeSites: ['src/engine/siegeResolution.ts'],
    readSites: ['src/engine/unrestPressure.ts', 'src/engine/unrestPressure/inputs.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1934. unrestPressure.test.ts: a siege actor naming the town sets the siege input to SIEGE_PRESSURE and stamps lastSiegeSeenTick; with the siege gone the term lingers the next day.',
    },
  },
  {
    id: 'lawless-halves-town-tax',
    producerSystem: 'Effects & Conditions',
    consumerSystem: ECONOMY,
    intent:
      'A Lawless town pays its holder half its tax (THR-1934 S1). townTaxOf(settlement, graph) multiplies by LAWLESS_TOWN_TAX_FACTOR 0.5 when the settlement has an outgoing has_trait edge to trait.condition.location.lawless; computePurseIncome and war aims\' townValueFor pass the graph, so a lawless town is worth less to hold and to take. Without a graph the result is unchanged.',
    ulTerms: ['Settlement', 'Faction'],
    mechanism: { kind: 'function', symbols: ['LOCATION_TRAIT_IDS', 'townTaxOf'], module: 'src/engine/factionPurse/income.ts' },
    writeSites: ['src/engine/phaseLocationTraits.ts'],
    readSites: ['src/engine/factionPurse/income.ts', 'src/engine/warAims/townValue.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1934. unrestPressure.test.ts: a fixture town\'s townTaxOf with the lawless edge is LAWLESS_TOWN_TAX_FACTOR × the same town untraited; without a graph the old value stands.',
    },
  },
  {
    id: 'restless-moves-people',
    producerSystem: ECONOMY,
    consumerSystem: 'Movement & Colocation',
    intent:
      'A Restless town loses people (THR-1934 S1). Every RESTLESS_LEAVE_DAYS 3 days of the restless trait, the nearest fed, calm settlement within MIGRATION_RADIUS_HEXES 6 (same tax holder first) gains a person and the town loses one — once the settlement economy counts population; before it, skipped and traced — and the town\'s most recent arrival gets a relocationIntent (source unrest) toward it, which the movement pull scores like any intent.',
    ulTerms: ['Settlement', 'Unrest'],
    mechanism: { kind: 'node-prop', symbols: ['relocationIntent', 'population'] },
    writeSites: ['src/engine/unrestPressure.ts'],
    readSites: ['src/engine/relocationIntent.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1934. unrestPressure.test.ts: the latest arrival leans to the nearest fed, calm town (not the nearer hungry one, not the nearer Restless one, not the one past 6 hexes); with population counted the two towns move −1 / +1. measure:unrest: 0 leave-rule violations on seeds 42 / 99 / 7.',
    },
  },
  {
    id: 'scarcity-arc-seeds-granary-riot',
    producerSystem: ECONOMY,
    consumerSystem: ENCOUNTERS,
    intent:
      'A hungry town\'s anger becomes the granary riot (THR-1934 S1). Under UNREST_PRESSURE_ENABLED the scarcity arc\'s unrest phase seeds encounter.town.granary_riot (was cg.quest) and adds no unrest jump (hunger carries it); the unrest phase seeds the same template the day a hungry town turns Lawless, at most once per RIOT_SEED_COOLDOWN_DAYS 10.',
    ulTerms: ['Settlement', 'Encounter'],
    mechanism: { kind: 'function', symbols: ['GRANARY_RIOT_TEMPLATE_ID', 'encounter.town.granary_riot'], module: 'src/data/unrest-pressure-constants.ts' },
    writeSites: ['src/engine/phases/economicPower.ts', 'src/engine/unrestPressure.ts'],
    readSites: ['src/data/encounters/granary-riot.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1934. economicPower.test.ts: the arc\'s unrest phase seeds the granary riot template and leaves unrest unmoved; unrestPressure.test.ts: one riot seed the day a hungry town turns Lawless, none the next day. measure:unrest: 0 arc jumps, 6 / 5 / 2 Lawless riot seeds on seeds 42 / 99 / 7.',
    },
  },
  {
    id: 'larder-seeds-hunger-stories',
    producerSystem: ECONOMY,
    consumerSystem: ENCOUNTERS,
    intent:
      'Hunger\'s stories are planted (THR-2040). In the unrest daily pass, after the riot, a town\'s larder reads hungerDays (famine) and foodSurplusDays / foodBalance (glut: 3 surplus days at a balance of at least 0.75). On hungry day FAMINE_SEED_DAY 2 it plants one famine row (FAMINE_SEED_ROWS) for a resident; once per glut run, on its first day the guards allow, one plenty row (PLENTY_SEED_ROWS; larderGlutRunTold; a town glutted at its first read gets a hash-staggered cooldown). At most one per town per LARDER_SEED_COOLDOWN_DAYS 10 (larderLastSeedTick); none within the cooldown of a riot seed (unrestLastRiotSeedTick) or a scarcity-arc move. The reverse guard: the scarcity arc\'s hoarding seed (phases/economicPower.ts) waits while larderLastFamineSeedTick (written by famine plants only) is within the cooldown, so one shortage plants one hunger story; the withheld seed is named in the arc\'s phase trace. The row must be accepted where the chosen resident stands (templateAcceptsWhereTheyStand) and asks no hold; the pick is a stable hash, no PRNG draw. Seeds join the riot\'s pendingEncounterSeeds write.',
    ulTerms: ['Settlement', 'Encounter'],
    mechanism: { kind: 'node-prop', symbols: ['hungerDays', 'foodSurplusDays', 'foodBalance', 'larderLastSeedTick', 'larderLastFamineSeedTick', 'larderWasGlut'] },
    writeSites: ['src/engine/larderSeeds.ts'],
    readSites: ['src/engine/larderSeeds.ts', 'src/engine/phases/economicPower.ts'],
    verifiedLive: {
      date: '2026-10-28',
      evidence: 'THR-2040. economicPower.test.ts: a town with a fresh larderLastFamineSeedTick gets no hoarding seed (traced) while its arc still moves; a plenty-only stamp withholds nothing. larderSeeds.test.ts (17): famine plants on day 2 only; a glut run tells one story on its first day the guards allow; a town glutted at its first read plants on a staggered day; the cooldown / riot / scarcity-arc / no-resident / disabled guards; a Place-gated row judged at the resident; a job-cast row only for its trade; a stable pick. npm run census:larder (seeds 42,99,7,1,2,3 × 360, medium), off vs on: hungry spells with a famine scene 10/52 (19.2%) → 40/48 (83.3%); glut runs with a plenty scene 39/99 (39.4%) → 87/98 (88.8%); fed towns famine 5.0% → 4.5%, plenty 3.3% → 3.1%; 122 seeds planted, 121 taken up.',
    },
  },
  // ── THR-1957 S2 — the town turns ──────────────────────────────────────
  {
    id: 'town-defection-moves-controls',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'A held town On the edge turns to a better lord (THR-1957 S2). Once a day the unrest phase weighs every faction that holds a settlement within DEFECTION_RADIUS_HEXES 8 (protection from the crown\'s offer term over this town, standing, fed, solvent); when the best beats the holder by DEFECTION_MARGIN 0.4 the holder\'s controls edges are retargeted to it with via defection and takenFrom, the old holder\'s relates_to toward it drops past the enemy line (DEFECTION_GRUDGE_SENTIMENT −0.35, defectionTick) and it adopts a revenge ambition whose grievanceSourceId / targetNodeId name the lord and the town. The crown\'s holding_lost reads takenFrom; war aims\' isEnemyFaction reads the grudge.',
    ulTerms: ['Settlement', 'Unrest', 'Faction', 'Ambition'],
    mechanism: { kind: 'edge', symbols: ['controls', 'relates_to', 'pursues'] },
    writeSites: ['src/engine/unrestPressure/defection.ts', 'src/engine/factionAmbitions.ts'],
    readSites: ['src/engine/crown.ts', 'src/engine/warAims/enemy.ts', 'src/engine/factionAmbitions.ts'],
    verifiedLive: {
      date: '2026-10-20',
      evidence:
        'THR-1957. src/engine/__tests__/unrestPressureS2.test.ts: a fed, solvent neighbour with a hall in the town beats a broke holder and the town defects on the next daily pass — controls moves (via defection, takenFrom), the grudge reads as enemies under isEnemyFaction, and the holder pursues revenge naming the town; a holder that feeds and pays keeps it; the cooldown holds.',
    },
  },
  {
    id: 'rising-founds-rebel',
    producerSystem: ECONOMY,
    consumerSystem: FACTIONS,
    intent:
      'A held town at RISING_THRESHOLD 90 throws off its holder (THR-1957 S2). The holder\'s members who live there split off through the shared splinter writes (factionSplinter.ts, the new resident_of member selector); with none, the highest-ranked resident founds a free town through foundFaction. Either way the new faction takes the town\'s controls (via rising, takenFrom) and hostile_to is written both ways (reason rising), which war aims\' enemy rule reads. No resident: no rising.',
    ulTerms: ['Settlement', 'Unrest', 'Faction'],
    mechanism: { kind: 'edge', symbols: ['controls', 'hostile_to', 'member_of'] },
    writeSites: ['src/engine/unrestPressure/rising.ts', 'src/engine/factionSplinter.ts'],
    readSites: ['src/engine/warAims/enemy.ts', 'src/engine/crown.ts'],
    verifiedLive: {
      date: '2026-10-20',
      evidence:
        'THR-1957. unrestPressureS2.test.ts: resident members split off, take the town and are hostile to the old holder (isEnemyFaction true); with no member resident a resident founds "The Free Town of Ferris", which takes the town; no resident leaves the holder in place; the phase writes the A Town Rises chronicle line.',
    },
  },
  // ── THR-1935 S1 — prayers and the faithful ───────────────────────────
  {
    id: 'hungry-town-prays-on-gods-ground',
    producerSystem: ECONOMY,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A hungry town on the god\'s own ground prays (THR-1935 S1). The daily prayer phase (after location_trait) opens a prayer event (eventKind prayer, occurred_at → the town) when a settlement bears the restless trait, hunger is its largest unrestInputs term, it reads Touched or better on the player god\'s Dominion and its 30-day cooldown is clear. The place page and the chronicle say it; the town keeps lastPrayerTick and activePrayerId.',
    ulTerms: ['Settlement', 'Unrest', 'Hunger', 'Dominion'],
    mechanism: { kind: 'function', symbols: ['placePrayerView', 'listPrayers'], module: 'src/engine/prayers.ts' },
    writeSites: ['src/engine/prayers.ts'],
    readSites: ['src/engine/prayers.ts', 'src/engine/views/subjects/placeRows.ts', 'src/components/Game/debug/EconomyDebugTab.tsx'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: a Restless, hunger-led, Touched town opens one prayer with occurred_at → the town and none again inside the cooldown; a Foreign town, a poverty-led town and a calm town open none.',
    },
  },
  {
    id: 'answered-prayer-pushes-dominion',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: QUINTESSENCE,
    intent:
      'Answering a prayer widens the god\'s ground (THR-1935 S1). A successful player cast of a card flagged answers_prayer (Bless the Harvest, Open the Markets) on a praying town writes participated_in god → prayer and queues ANSWERED_PRAYER_DOMINION_PRESSURE 2 on pendingSpherePressures, split by bought points (source prayer_answered); on a hungry town off the god\'s ground it queues UNBIDDEN_AID_DOMINION_PRESSURE 1 (source unbidden_aid) and sets the cooldown.',
    ulTerms: ['Dominion', 'Sphere', 'Settlement'],
    mechanism: { kind: 'state-field', symbols: ['pendingSpherePressures', 'prayer_answered', 'unbidden_aid'] },
    writeSites: ['src/engine/unifiedActionResolution.ts', 'src/engine/prayers.ts'],
    readSites: ['src/engine/phaseSpherePressure.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: Bless the Harvest on a praying town writes participated_in and pushes summing to 2 split mind 0.6 / spirit 0.4; a failed cast and an unflagged card do nothing; a hungry Foreign town pushes 1 once inside the cooldown.',
    },
  },
  {
    id: 'recovered-town-keeps-faith',
    producerSystem: ECONOMY,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A town that recovers keeps faith (THR-1935 S1). An answered prayer whose town loses the restless chip within PRAYER_RECOVERY_WINDOW_DAYS 30 becomes a faithfulCommunity essence source (the god\'s primary by bought points, sanctity 0.5) with the god\'s controls edge, written through the extracted consecrate helper; at most FAITHFUL_COMMUNITY_MAX 4 per god, one bag per host. computeSourceIncome pays it, chargeSourceUpkeep charges it, the Covenants list shows its faith line.',
    ulTerms: ['Essence', 'Settlement', 'Sphere'],
    mechanism: { kind: 'node-prop', symbols: ['essenceSource', 'faithfulCommunity'] },
    writeSites: ['src/engine/prayers.ts', 'src/engine/essenceSourceWrite.ts'],
    readSites: ['src/engine/essenceSources.ts', 'src/components/Game/ascendant-bar/selectors.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: an answered town that loses Restless hosts a faithfulCommunity source of mind at 0.5 with the controls edge, and selectCovenantRows titles it "Millbrook keeps faith with you."; a fifth town forms none.',
    },
  },
  {
    id: 'faithful-sanctity-reads-staples',
    producerSystem: ECONOMY,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'A faithful town\'s faith rides its bread (THR-1935 S1). computeSanctitySustenance scores a faithfulCommunity source against the host\'s staple goods (category staple) whatever its sphere: fed holds it at the nurture ceiling, scarce drains it; the prayer phase removes the bag and the faith\'s own controls edge at FAITHFUL_LAPSE_SANCTITY 0, and Sanctify cannot raise it.',
    ulTerms: ['Essence', 'Stock Tier', 'Settlement'],
    mechanism: { kind: 'function', symbols: ['scoreSphereAffinity', 'computeSanctitySustenance'], module: 'src/engine/essenceEconomyBridge.ts' },
    writeSites: ['src/engine/essenceSources.ts', 'src/engine/prayers.ts'],
    readSites: ['src/engine/essenceEconomyBridge.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: adequate staples give zero drift, scarce staples a negative one; run to zero, the source and its controls edge are gone and the lapse line fires.',
    },
  },
  {
    id: 'slighted-town-heads-rival-raids',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: 'Rival Gods & Schemes',
    intent:
      'An ignored prayer draws a rival (THR-1935 S1). A prayer whose window closes unanswered stamps prayerSlightedUntilTick (PRAYER_SLIGHT_DAYS 10) on its town; landRivalProbe and selectSchemeTarget pick a slighted town in the god\'s turf first, ties to the lower id, with no seeded draw, still inside raidAllowanceLeft / recordRaidLanding. The slight clears on its first landing.',
    ulTerms: ['Settlement', 'Dominion', 'Opposing Dominion'],
    mechanism: { kind: 'function', symbols: ['pickSlightedTown', 'landOnSlightedTown'], module: 'src/engine/prayers.ts' },
    writeSites: ['src/engine/prayers.ts'],
    readSites: ['src/engine/orchestrator.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: with ten turf towns and one slighted, landRivalProbe lands on the slighted town with an rng that throws if drawn, clears the slight, and spends the day\'s one landing.',
    },
  },
  {
    id: 'starve-faithful-drains-faith',
    producerSystem: 'Rival Gods & Schemes',
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'The rival starves your faithful (THR-1935 S1). The economic scheme\'s starve-faithful crack drops a faithful town\'s sanctity by STARVE_FAITHFUL_SANCTITY_DRAIN 0.25 (trace prayer.faith_starved) and adds its chronicle line; the lapse rule then applies. A target with no faithful town changes nothing new.',
    ulTerms: ['Essence', 'Settlement'],
    mechanism: { kind: 'function', symbols: ['starveFaithful'], module: 'src/engine/prayers.ts' },
    writeSites: ['src/engine/prayers.ts'],
    readSites: ['src/engine/orchestrator.ts'],
    verifiedLive: {
      date: '2026-10-17',
      evidence: 'THR-1935. prayers.test.ts: starveFaithful on a faithful town drops its sanctity by 0.25 and names the rival; on a town without faith it returns null.',
    },
  },
  {
    id: 'encounter-hex-lights-stage',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: 'Attention, Chronicle & Narrative',
    intent:
      'An encounter lights its own place on the Stage (THR-1895, plan THR-1877 § D9; THR-1822 D16 step 5). Every encounter adapter (unified, simple, gate duty) writes the notification hexCol / hexRow into the stage model header; GameView hands it to the stage selector, and resolveMomentHexes lights that hex first (litSource beat), else the Location of the mortal, so the camera eases the place into the Stage window.',
    ulTerms: ['Encounter', 'Location'],
    mechanism: { kind: 'property', symbols: ['hexCol', 'hexRow'] },
    writeSites: [
      'src/engine/views/stage/buildUnifiedEncounterStageModel.ts',
      'src/engine/views/stage/buildSimpleEncounterStageModel.ts',
      'src/engine/views/stage/buildGateDutyEncounterStageModel.ts',
    ],
    readSites: ['src/components/Game/GameView.tsx'],
    verifiedLive: {
      date: '2026-10-20',
      evidence: 'THR-1895. On ?view=game&seeded&size=medium&forceencounters at 1920x1080, getStage() reported the encounter with vm.litSource beat and litHex 16,12 inside the 280 px window (litHexInWindow true); buildGateDutyEncounterStageModel.test.ts pins the gate-duty header hex.',
    },
  },
  {
    id: 'threaded-growth-reaches-chronicle',
    producerSystem: 'Encounters & Dilemmas',
    consumerSystem: NARRATIVE,
    intent:
      'The Chronicle tells growth only about mortals the god follows, in words (THR-1986, plan THR-1980 E4). Each tier-up (encounter and unified-action resolution), rarity graduation and critical success declares `chronicleGate: "threaded_only"` and a `playerProse` line with no tier number and no Q; `phaseNarrative` admits it only when `isThreadedByPlayer` holds for its actor, and reads `playerProse ?? message`. Each rarity block asks the same gate before its own direct Chronicle push. A skip is traced as `chronicle.intake.skipped`; `CHRONICLE_THREADED_GROWTH_ONLY` turns the gate off. `message` is unchanged for traces and logs.',
    ulTerms: ['Chronicle', 'Thread'],
    mechanism: { kind: 'property', symbols: ['chronicleGate', 'playerProse'] },
    writeSites: ['src/engine/orchestrator.ts', 'src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/chronicleGrowth.ts', 'src/engine/orchestrator.ts'],
  },
  // ── THR-1969 — the god's stake S3: market cards and the two promises ──────
  {
    id: 'blessed-holding-multiplies-yield',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: ECONOMY,
    intent:
      'Bless the Holding funds what a place holds (THR-1969, THR-1935 S3). Its bless_holding op writes the god\'s blessed edge (kind holding_yield, untilTick = cast + BLESS_HOLDING_DAYS days, mult BLESS_HOLDING_YIELD_MULT 1.5) on a place a faction controls or a mortal owns; a recast extends, never stacks; an unheld place is refused. While it lives the faction purse\'s town tax and place yield and holding income\'s freehold and tithe on that place pay ×1.5; the purse day sweeps it at untilTick.',
    ulTerms: ['Settlement', 'Freehold'],
    mechanism: { kind: 'function', symbols: ['holdingBlessingMult', 'blessHolding', 'sweepExpiredHoldingBlessings'], module: 'src/engine/godsStake.ts' },
    writeSites: ['src/engine/graphOpExecutor.ts', 'src/engine/godsStake.ts', 'src/engine/factionPurse.ts'],
    readSites: ['src/engine/factionPurse/income.ts', 'src/engine/holdingIncome.ts', 'src/engine/unifiedActionResolution.ts'],
    verifiedLive: {
      date: '2026-10-24',
      evidence: 'THR-1969. godsStake.test.ts: a faction-held town\'s tax term in the next economy.purse.day trace is TOWN_TAX_BASE × 1.5 (+ the unblessed town) and back to 2 × TOWN_TAX_BASE on the first pay day at untilTick, with the edge swept; a recast keeps one edge; an unheld place is refused; a freehold pays × 1.5 only while the blessing lives.',
    },
  },
  {
    id: 'claim-resource-pays-good-sphere',
    producerSystem: ECONOMY,
    consumerSystem: 'Essence & Divine Economy',
    intent:
      'Claim Resource pays in what it claims (THR-1969, THR-1935 S3). A control effect whose ControlSpec says incomeFrom claimed_good binds the most abundant deposit at establishment (claimedGoodId, claimedGoodLocationId); each tick phaseControlEffects credits the good\'s resource-class primarySphere × CLAIM_RESOURCE_BASE_INCOME 0.5 × CLAIM_RESOURCE_TIER_MULT by its live stock tier (scarce 0.5, adequate 1, surplus 1.5) and carries the resolved perTickIncome on the effect for the forecast. A good with no class pays the static perTickIncome (0.5 Matter).',
    ulTerms: ['Stock Tier', 'Sphere', 'Essence'],
    mechanism: { kind: 'function', symbols: ['claimedGoodIncome'], module: 'src/engine/godsStake.ts' },
    writeSites: ['src/engine/controlEffectSpawn.ts'],
    readSites: ['src/engine/phaseControlEffects.ts'],
    verifiedLive: {
      date: '2026-10-24',
      evidence: 'THR-1969. godsStake.test.ts: spawnControlEffect on a grain hamlet binds grain; phaseControlEffects credits 0.75 Life on surplus, 0.5 on adequate, 0.25 on scarce; an unclassed good pays 0.5 Matter.',
    },
  },
  {
    id: 'opened-markets-draw-a-thieves-guild',
    producerSystem: 'Essence & Divine Economy',
    consumerSystem: AMBITIONS,
    intent:
      'Open the Markets\' thieves\' guild comes true (THR-1969, THR-1935 S3). The card\'s mark_markets_opened op stamps marketsOpenedTick on the town; from LOC_OPEN_MARKETS_THIEVES_DELAY_TICKS after, for THIEVES_GUILD_OFFER_DAYS, while the town\'s prosperity is at LOC_OPEN_MARKETS_THIEVES_GUILD_THRESHOLD 75 or more, scoreUnifiedBoard multiplies a Shadow-led resident\'s cell.create.faction temperament weight by THIEVES_GUILD_OFFER_WANT 1.5 (thievesGuildOffer on the board entry and its trace). The founded guild\'s calling (FOUNDED_GUILD_TYPE_BY_REACH shadow → thieves) makes it a thieves\' guild.',
    ulTerms: ['Settlement', 'Undertaking', 'Faction'],
    mechanism: { kind: 'property', symbols: ['marketsOpenedTick', 'thievesGuildOffer'] },
    writeSites: ['src/engine/graphOpExecutor.ts', 'src/engine/godsStake.ts'],
    readSites: ['src/engine/decisionBoard.ts', 'src/engine/phaseAgentDecision.ts'],
    verifiedLive: {
      date: '2026-10-24',
      evidence: 'THR-1969. godsStake.test.ts: the card stamps the tick; the offer opens at the delay and closes after the offer days or below prosperity 75; a Shadow-led resident\'s create × faction entry carries thievesGuildOffer 1.5 and temperamentWeight × 1.5, a Gold-led one none.',
    },
  },
  // ── THR-2062 — Attention has a price ──────────────────────────────────
  {
    id: 'thread-tug-spend-single-writer',
    producerSystem: NARRATIVE,
    consumerSystem: NARRATIVE,
    intent:
      'Answering a Thread Tug spends Attention through one engine writer. attendThreadTug (attentionPool.ts) prices the tug (tugAttendCost: a livelihood tug costs LIVELIHOOD_TUG_ATTEND_COST 0, a chapter tug threat × court), refuses when the pool cannot pay, writes attentionPool on the ascendant and traces attention_pool with cause attend_tug. The badge\'s hook only selects the mortal, touches the world and commits the attended flag; it no longer writes the pool itself. The god rail\'s gauge renders only while attentionCanBeSpent holds (a mortal on Lives on is in the court).',
    ulTerms: ['Thread Tug'],
    mechanism: { kind: 'function', symbols: ['attendThreadTug', 'attentionCanBeSpent'], module: 'src/engine/attentionPool.ts' },
    writeSites: ['src/engine/attentionPool.ts'],
    readSites: [
      'src/components/Game/hooks/useAgentInteraction.ts',
      'src/engine/views/godRail.ts',
      'scripts/census-attention.ts',
    ],
    verifiedLive: {
      date: '2026-10-28',
      evidence:
        'THR-2062. attentionPool.test.ts pins the spend, the refusal, the four null cases and the free livelihood answer; npm run census:attention (seeds 42/99/7 × 360 ticks, a greedy player spending through attendThreadTug) shows a First-alone pool that never leaves full and a 3-retinue Lives-on pool below half on 25 % · 40 % · 80 % of ticks; grep "properties.attentionPool =" src/components is empty.',
    },
  },
  {
    id: 'livelihood-tug-once-per-crossing',
    producerSystem: ECONOMY,
    consumerSystem: NARRATIVE,
    intent:
      'A bonded mortal\'s home in famine or glut pulls one livelihood Thread Tug per crossing (THR-2062 E2, narrowing THR-615): the resource instance remembers livelihoodPulledTier and clears it when the good returns to adequate. The tug carries kind livelihood with the good and tier, so the badge names the good in resourceWord\'s word and answering it is free. A pause-mode thread raises no chapter tug at all (phaseAttention traces curator_decision skipped / pause_mode_thread).',
    ulTerms: ['Thread Tug', 'Settlement'],
    mechanism: { kind: 'property', symbols: ['livelihoodPulledTier', 'livelihoodResourceId'] },
    writeSites: ['src/engine/phases/resourceStockTiers.ts'],
    readSites: ['src/components/Game/threadTugBadgeModel.ts', 'scripts/census-attention.ts'],
    verifiedLive: {
      date: '2026-10-28',
      evidence:
        'THR-2062. phaseResourceStockTiers.test.ts: a lasting famine pulls once and not again after its tug lapses; recovery to adequate clears the marker and a second fall pulls again. Census: zero livelihood repeats inside a crossing on seeds 42/99/7.',
    },
  },
  {
    id: 'rival-temper-cause-feeds-rival-panel',
    producerSystem: 'Rival Gods & Schemes',
    consumerSystem: NARRATIVE,
    intent:
      'A rival\'s temper says why (THR-2185). `phaseRivalActions` writes `RivalState.hostilityCause` on each rise (a scheme beat, or the god breaking a scheme, with the target place) and `lastPressed` when a probe lands (`landRivalProbe` now returns the landing; `rivalProbeMove` raises its toast only then, keeping the old flavour draw so the seeded stream is unchanged), and cools temper once a quiet day to `RIVAL_HOSTILITY_START`. The Rival gods panel reads both through `engine/views/rivalEntry.ts`: the cause sentence after the temper word, the last place pressed as a link, and the answer line. Every change emits `rival.hostility_changed`.',
    ulTerms: ['Dominion'],
    mechanism: { kind: 'node-prop', symbols: ['hostilityCause', 'lastPressed'] },
    writeSites: ['src/engine/orchestrator.ts'],
    readSites: ['src/engine/views/rivalEntry.ts'],
  },
  {
    id: 'rival-definitions-name-dominion-drops',
    producerSystem: 'Rival Gods & Schemes',
    consumerSystem: QUINTESSENCE,
    intent:
      'The Chronicle names the rival (THR-2185). Rivals are run state, not graph nodes, so a raid\'s day line and the hex drop badge name the rival from `state.rivalDefinitions` (`rivalNameLookup` in `phaseDominion.ts`; `diffDominionDrops` takes the same lookup from `updateDominionDrops`). A rival it cannot name gets the untended line, never the raw id. Read only.',
    ulTerms: ['Dominion'],
    mechanism: { kind: 'function', symbols: ['rivalNameLookup', 'rivalNameOf'] },
    writeSites: ['src/engine/phaseDominion.ts'],
    readSites: ['src/engine/phaseDominion.ts', 'src/engine/dominionProjection.ts'],
  },
  {
    id: 'rival-toast-location-ref-opens-place',
    producerSystem: 'Rival Gods & Schemes',
    consumerSystem: NARRATIVE,
    intent:
      'A rival toast opens the place (THR-2185). Every `rival_action` toast with a target (a landing, a scheme launch, a drain, a desecration, a crack) carries `refs: [{ kind: \'location\' }]`, and `deriveNavigationTarget` opens that place, whose Act block lists the god\'s cards for it.',
    ulTerms: ['Dominion'],
    mechanism: { kind: 'event', symbols: ['rival_action'] },
    writeSites: ['src/engine/orchestrator.ts'],
    readSites: ['src/engine/notificationRouter.ts'],
  },
  {
    id: 'step-card-lines-reach-the-reader',
    producerSystem: ENCOUNTERS,
    consumerSystem: NARRATIVE,
    intent:
      'Your cards say how they landed (THR-2187). When a step resolves, `executeStepResult` freezes `StepProseRecord.cardLines`: each committed card\'s `bandProse` line for the band, or the nearest band on its side (`CARD_BAND_FALLBACK`), at most `MAX_CARD_LINES_PER_STEP` in commit order, enriched with the step context and the seeded rng, as "<card name> — <line>" (`cardBandLines` in `encounters/nudges.ts`). The Stage step model and the chapter archive copy the frozen strings, never re-enrich; the Stage step replay and the Ledger step render them under the afterimage. Kill switch `CARD_LINES_ENABLED`.',
    ulTerms: ['Band Fragment'],
    mechanism: { kind: 'state-field', symbols: ['cardLines'] },
    writeSites: ['src/engine/unifiedActionResolution.ts'],
    readSites: ['src/engine/views/stage/buildUnifiedEncounterStageModel.ts', 'src/engine/chapterArchive.ts'],
  },
];

/** A malformed row — surfaced in the generated output rather than thrown (NFP #4). */
export interface RegistryError {
  contractId: string;
  problem: string;
}

/**
 * Structural validation. Contract *liveness* is the generator's job; this only
 * catches rows that could never classify meaningfully — unknown subsystem names,
 * duplicate ids, empty symbol lists, malformed ticket references.
 */
export function validateRegistry(contracts: readonly Contract[] = CONTRACTS): RegistryError[] {
  const errors: RegistryError[] = [];
  const seen = new Set<string>();
  const TICKET_RE = /^THR-\d+$/;

  for (const c of contracts) {
    if (seen.has(c.id)) errors.push({ contractId: c.id, problem: 'duplicate contract id' });
    seen.add(c.id);

    for (const [field, value] of [
      ['producerSystem', c.producerSystem],
      ['consumerSystem', c.consumerSystem],
    ] as const) {
      if (!SUBSYSTEM_NAMES.has(value)) {
        errors.push({
          contractId: c.id,
          problem: `${field} "${value}" is not in the shared subsystem registry (scripts/subsystems-registry.ts)`,
        });
      }
    }

    if (c.mechanism.symbols.length === 0) {
      errors.push({ contractId: c.id, problem: 'mechanism.symbols is empty — nothing to grep' });
    }
    if (c.deferralTicket && !TICKET_RE.test(c.deferralTicket)) {
      errors.push({ contractId: c.id, problem: `deferralTicket "${c.deferralTicket}" is not a THR-<n> reference` });
    }
    if (c.badgeOverride && !TICKET_RE.test(c.badgeOverride.deferralTicket)) {
      errors.push({
        contractId: c.id,
        problem: `badgeOverride.deferralTicket "${c.badgeOverride.deferralTicket}" is not a THR-<n> reference`,
      });
    }
  }
  return errors;
}
