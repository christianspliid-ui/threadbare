# Systems Inventory

> **GENERATED FILE — do not edit by hand.** Regenerate with `npm run generate-systems-inventory`.
> Ground truth: the subsystem registry in `scripts/generate-systems-inventory.ts` + `orchestrator.ts` phase comments + the `ENGINE_PHASES` registry + every module under `src/engine/**` + a headless run.

This is the **substrate-existence surface** for the design workflow (THR-658). Before drafting any plan
with an Engine pillar, grep this file (and `src/engine/`) for the domain nouns of your premise. If a
subsystem already exists here, your plan must say whether it **extends / activates / replaces** it —
never propose a green-field build of something already listed. A 🟠 DORMANT badge means *wired but no
matching output was observed* in the standard run — it exists; it is not missing.

**Run inputs:** seed `42`, `120` ticks, `medium` map.

**Badge:** 🟢 ACTIVE = produced matching runtime output · 🟠 DORMANT = wired, no matching output observed · ⚪ UNKNOWN = run unavailable.
DORMANT is a keyword-match heuristic against one seed — a strong signal, but a phase that emits under a shared category name can read DORMANT while still doing work; verify before assuming truly unused.

## ⚠️ Built-but-dormant subsystems

Registered but producing no matching output in the standard run. **The highest-risk substrate for a
design agent** — they exist, are easy to miss (no playtest or screenshot reveals them), and a
green-field plan will silently duplicate them. This is the exact failure THR-614 hit.

| Subsystem | Aliases | Domains | Note |
|---|---|---|---|
| Diagnostics & Incident Capture | diagnostics, incident, snapshot, health, crash, flight recorder | `diagnostics`, `incident` | THR-1134. The tick-end health validator and crash log, the incident flight recorder on `SimulationRuntime`, and the bundle assembler behind Settings → Trouble → Save a snapshot. **Expect a DORMANT badge on a healthy headless run, and read it as good news:** two of its three activity signals (`tick_health`, `tick_crash`) only fire when something has gone wrong, and the third (`incident_bundle`) only when a person presses the button — neither happens in the inventory's 120-tick sweep. The collector itself runs every tick in every session, production included. |
| Companies & Group Travel | company, companies, group, party, band, fellowship, cohesion | `groups` | Small named companies of unique agents (THR-74): formation from colocated compatible agents, shared movement with dissent, event-driven cohesion, dissolution that persists as history. Distinct from War & Armies — armies are faction-scale with an abstract headcount, companies are <=10 named individuals who keep their own decision loops. |

## Subsystem registry

One row per player-meaningful subsystem, with the engine domains + tick phases that implement it and a
generated activity badge. **Search here first** — the aliases column carries the nouns (incl. legacy
names like `TB-073`) a premise might use.

| Subsystem | Status | Aliases (search keys) | Domains | Tick phases |
|---|---|---|---|---|
| **War, Armies & Battles** | 🟢 ACTIVE | war, warfare, army, armies, battle, siege, warband, conflict, invasion, cohesion, campaign | `army`, `battle` | `2.352`, `2.355`, `2.356`, `2.357` |
| **Factions & Succession** | 🟢 ACTIVE | faction, guild, order, succession, rank, schism | `faction`, `chosenfactionpowers`, `schism` | `6.55`, `6.56`, `6.629` |
| **Rival Gods & Schemes** | 🟢 ACTIVE | rival, rivals, scheme, pantheon, antagonist | `rival` | `2a.605`, `3` |
| **Doom Clock & Journey** | 🟢 ACTIVE | doom, journey, apocalypse, end-times, clock | `doom`, `journey` | `1.5`, `1.8`, `8`, `doom` |
| **Mandate** | 🟢 ACTIVE | mandate, divine mandate, objective | `mandate` | `mandate` |
| **Essence & Divine Economy** | 🟢 ACTIVE | essence, divine economy, income, wellspring, essence source, prayer, faithful | `essence`, `essencesource`, `control`, `player`, `prayers` | `2a.9`, `5.9`, `6`, `6.1`, `6.6`, `6.715`, `6.6386` |
| **Encounters & Dilemmas** | 🟢 ACTIVE | encounter, dilemma, aftermath, chapter, reaction, content object, content tag, content query, tag vocabulary, appointment, rendezvous, due tick | `encounter`, `encounters`, `dilemma`, `fights` | `2`, `2a.5`, `2a.7`, `2a.6`, `2a.62`, `2a.8`, `2b`, `2b.2`, `2.361`, `2.5`, `2.55` |
| **Culture** | 🟢 ACTIVE | culture, cultural, mores, tradition, phonetics | `culture`, `cultural` | — |
| **Personality & Emergent Traits** | 🟢 ACTIVE | personality, trait, traits, becoming, axiological, temperament | `personality`, `core`, `trait`, `traits`, `artifact` | `6.626` |
| **Mortal Economy & Prosperity** | 🟢 ACTIVE | economy, trade, resource, resources, prosperity, gold, market, settlement, cargo, holding, freehold, wealth, tithe, toll | `resource`, `settlement`, `economic`, `trade`, `gold`, `prosperity`, `holding`, `yield` | `6.62`, `6.628`, `6.63`, `6.632`, `6.635`, `6.636`, `6.65`, `6.66` |
| **Ambitions & Undertakings** | 🟢 ACTIVE | ambition, undertaking, initiative, goal, mentorship, apprentice | `ambition`, `undertaking`, `mentorship` | — |
| **Attachments, Items & Possessions** | 🟢 ACTIVE | attachment, attachments, item, items, possession, possessions, artifact, equipment, blessing, retainer, agreement, content object, content tag, content query, tag vocabulary | `attachment`, `seed`, `holdings`, `companions`, `reward`, `content` | `2a.85` |
| **Ruins, Clues & Delves** | 🟢 ACTIVE | ruins, delve, dungeon, clue, lair, anomaly, quest | `ruins`, `delve`, `lair`, `anomaly` | `2.3575` |
| **Stealth, Detection & Hidden Marks** | 🟢 ACTIVE | stealth, detection, hidden, mark, disbelief, faith, signature | `stealth`, `detection`, `hidden` | `1.7`, `2a.605`, `2.356`, `2.36`, `2.5`, `4`, `6.7` |
| **Attention, Chronicle & Narrative** | 🟢 ACTIVE | attention, chronicle, digest, narrative, story, feed | `attention`, `chronicle`, `narrative` | `2a.65`, `6.66`, `5` |
| **Diagnostics & Incident Capture** | 🟠 DORMANT | diagnostics, incident, snapshot, health, crash, flight recorder | `diagnostics`, `incident` | — |
| **Omens & Atmospheric Pressure** | 🟢 ACTIVE | omen, pressure, atmosphere, portent, foreshadowing | `omen`, `foreshadowing`, `emittedomen` | `1.7`, `2a.605`, `6.637`, `6.639`, `6.6391` |
| **Strategic Projects & Control** | 🟢 ACTIVE | strategic, project, control, contestation, territory | `strategic`, `contestation`, `control` | `2a.55`, `6.1` |
| **Ascendant Beats & Progression** | 🟢 ACTIVE | beat, spine, director, ascendant progression, milestone | `ascendantbeat`, `ascendant` | `1.5`, `1.7`, `1.75` |
| **Companies & Group Travel** | 🟠 DORMANT | company, companies, group, party, band, fellowship, cohesion | `groups` | `2.34` |
| **Movement & Colocation** | 🟢 ACTIVE | movement, travel, pathfinding, colocation, sublocation, appointment, rendezvous, due tick | `avatarmove`, `movement` | `2.35`, `2.352`, `2.36`, `2.361`, `2.37`, `2.4` |
| **Reputation & Influence** | 🟢 ACTIVE | reputation, influence, renown, standing | `reputation`, `influence`, `grievance` | `6.05`, `6.55`, `6.6`, `6.634`, `6.64` |
| **Secrets & Favors** | 🟢 ACTIVE | secret, secrets, favor, blackmail, leverage | `secrets`, `favor`, `secret`, `leverage` | — |
| **Effects & Conditions** | 🟢 ACTIVE | effect, condition, buff, debuff, status, possession, slot | `effect`, `effects`, `condition`, `conditiondecay`, `conditionoverflow`, `spell`, `caster` | `2a.4`, `2a.52`, `2a.85`, `6.625` |
| **Agent Lifecycle** | 🟢 ACTIVE | lifecycle, birth, death, migration, graduation, apotheosis, npc | `agentlifecycle`, `agent`, `apotheosis`, `anointsuccessor`, `npc`, `binding` | `2a.78`, `2.38`, `6.75` |
| **Intelligence, Knowledge & Familiarity** | 🟢 ACTIVE | intelligence, knowledge, familiarity, interaction, revelation, facet | `intelligence`, `interaction`, `familiarity`, `knowledge` | `2a.1`, `2.75`, `2.76`, `6.71` |
| **Spheres & Quintessence** | 🟢 ACTIVE | sphere, quintessence, foundation, creation, saturation, world-soul | `sphere`, `quintessence`, `saturation`, `cosmology`, `domain`, `capability`, `reach` | `2`, `6.638`, `6.639`, `6.6396`, `6.6395` |
| **World Generation, Terrain & Places** | 🟢 ACTIVE | worldgen, world generation, terrain, biome, elevation, climate, hydrology, hex map, tile, coastline, river, lake, settlement genome, sublocation, place, region, area | `world`, `worldgen`, `terrain`, `coastline`, `river`, `lake`, `depression`, `region`, `hex`, `sublocation`, `settlementgenome`, `road` | `6.635`, `6.636` |

- **War, Armies & Battles** — Built March 2026 as "Phase 12: Conflict & Destruction" / TB-073; activated + reconciled by THR-614; war aims (THR-1933 S1): enemies only (`warAims/enemy.ts`), defence first, value targeting by the purse town price within supply reach, a daily re-aim (`warAims.ts`). **Do not design a green-field war system** — extend or tune this one.
- **Factions & Succession** — Faction actions, ambitions, reputation, rank changes, succession, schism resolution. The crown (THR-1932): oaths of fealty and tax; a liege pays, feeds and commands the armies of vassals it pays (THR-1974, crown/wages.ts).
- **Rival Gods & Schemes** — Generated rivals from the World-Soul (NOT a fixed pantheon). 4-phase schemes = THR-66; economic family = THR-620. A town whose prayer went unanswered is the first a rival strikes; starve-the-faithful drains its faith (THR-1935).
- **Doom Clock & Journey** — The run's master clock; journey beats fire at thresholds.
- **Mandate** — The god's standing objective and its checkpoints.
- **Essence & Divine Economy** — Essence pool + sources (THR-611). Typed sources yield own-sphere income. Faithful towns from answered prayers ride their staples (THR-1935, prayers.ts).
- **Encounters & Dilemmas** — The core narrative engine — scoring, eligibility, resolution, aftermath reactions, chapter archive.
- **Culture** — Culture generation, gravity, tension, mores, phonetic naming.
- **Personality & Emergent Traits** — Layered: worldgen baseline → core → emergent traits (THR-527/542/561).
- **Mortal Economy & Prosperity** — Resource web, stock tiers, prosperity pulse, settlement tiers, trade routes, holding income (a seized route's toll, a freehold's keep, a controlled Location's tithe). M3: Dynamic Economy.
- **Ambitions & Undertakings** — Agent-level drives and the multi-tick undertakings that serve them; mentorship rides the undertaking checkpoint pass (THR-1292 §3 retired the separate initiative pipeline).
- **Attachments, Items & Possessions** — Items, conditions, blessings, agreements, retainers on `possesses` edges. Effects flow via `effects[]` → `collectTestShapers` (2026-03-31 generic effect system). Contract liveness audited 2026-07-23 (THR-717) — five leaked contracts, see `Docs/canon/interface-map.md`.
- **Ruins, Clues & Delves** — Ruin density seeding, clue discovery/decay, delve admission→progression→emergence, lair escalation.
- **Stealth, Detection & Hidden Marks** — Two audiences watch the god: mortals (disbelief→faith) and rivals (signature scans). Hidden-mark decay.
- **Attention, Chronicle & Narrative** — The attention pool (can't watch everything), the digest, and the run's chronicle/narrative feed.
- **Diagnostics & Incident Capture** — THR-1134. The tick-end health validator and crash log, the incident flight recorder on `SimulationRuntime`, and the bundle assembler behind Settings → Trouble → Save a snapshot. **Expect a DORMANT badge on a healthy headless run, and read it as good news:** two of its three activity signals (`tick_health`, `tick_crash`) only fire when something has gone wrong, and the third (`incident_bundle`) only when a person presses the button — neither happens in the inventory's 120-tick sweep. The collector itself runs every tick in every session, production included.
- **Omens & Atmospheric Pressure** — Atmospheric pressure tracks and emitted omens (THR-19); motive-receipt foreshadowing (THR-631).
- **Strategic Projects & Control** — Multi-tick strategic projects, control degradation, contestation resolution.
- **Ascendant Beats & Progression** — Ascendant beat director offers beats at doom/tier thresholds (THR-613). Deepening vs milestone beats.
- **Companies & Group Travel** — Small named companies of unique agents (THR-74): formation from colocated compatible agents, shared movement with dissent, event-driven cohesion, dissolution that persists as history. Distinct from War & Armies — armies are faction-scale with an abstract headcount, companies are <=10 named individuals who keep their own decision loops.
- **Movement & Colocation** — Goal-directed agent movement, same-hex colocation detection, sublocation dissolution.
- **Reputation & Influence** — Reach-polarity reputation traits and divine influence decay + tier promotion.
- **Secrets & Favors** — Secret/favor economy. If shown DORMANT, it produced no distinctly-named output this run — verify before assuming unused.
- **Effects & Conditions** — Per-agent effect bookkeeping (duration/cooldown/decay/stacking), effect shells, condition decay + overflow, slot caps.
- **Agent Lifecycle** — Agent death, birth, migration; NPC graduation to individuals; apotheosis capstone seeding on tier-4 mortals.
- **Intelligence, Knowledge & Familiarity** — Knowledge-facet accumulation from encounters/observations, interaction depth, intelligence reliability decay.
- **Spheres & Quintessence** — Sphere pressure resolution, quintessence tick, global World-Soul aggregation, magical saturation.
- **World Generation, Terrain & Places** — The map itself and what worldgen puts on it: Areas, Hexes, Locations, Places. Distinct from Movement & Colocation, which moves agents across them and owns sublocation dissolution; distinct from Mortal Economy & Prosperity, which owns what settlements produce rather than where they are.

## Unclassified tick phases

Wired phases that **no subsystem registry entry claims**. When this list is non-empty a new system has
landed without a registry row — add it to `SUBSYSTEMS` in the generator so the subsystem search stays
complete. (These phases still appear in the full wiring table below; they just lack a curated home.)

| Phase | Name | Tags |
|---|---|---|
| `2a` | Progress + resolve existing unified actions | — |
| `2a.15` | Threading rite drain | `THR-1644` |
| `2a.99` | Story breath anchors | `THR-1715` |
| `2b.1` | Stakes context | `THR-1727` |
| `2b.1a` | The chosen path | `THR-1988` |
| `3b` | Notable Agendas | `THR-630` |
| `6.15` | Dominion | `THR-1748` |
| `6.6295` | The crown | `THR-1932` |
| `6.625b` | Companion expiry | `THR-1096` |
| `6.625c` | Agreement expiry | `THR-1999` |
| `6.6355` | Founded places take their people | `THR-1839`, `THR-1849` |
| `6.6372` | Paymaster guard | `THR-2026` |
| `6.6385` | Location Traits | `THR-790` |
| `end` | Drift Decay — passive per-tick decay toward zero | `THR-323` |

## Tick-loop phases (full wiring)

Every phase the orchestrator runs each tick — inline `orchestrator.ts` comments then the `ENGINE_PHASES`
registry. The wiring ground truth: if it is on the tick path, it is here.

| Phase | Name | Legacy tags | Source |
|---|---|---|---|
| `2` | Balance telemetry for encounter failure quintessence erosion | — | orchestrator |
| `1.5` | Journey Beat — check if doom clock crossed a beat threshold for The First | — | orchestrator |
| `1.7` | Omen Agenda — select/rotate atmospheric pressure tracks, emit beats | `THR-19` | orchestrator |
| `1.7` | Ascendant Progression — god-side tier-crossing detection | `THR-613` | orchestrator |
| `1.75` | Ascendant Beat Director — decide which beat | — | orchestrator |
| `1.8` | Composition phase runner — advance phased event recipes tied to doom clock | `THR-225` | orchestrator |
| `2a` | Progress + resolve existing unified actions | — | orchestrator |
| `2a.1` | Thread-bind familiarity grant — when a bind_thread_* action resolves | — | orchestrator |
| `2a.15` | Threading rite drain | `THR-1644` | orchestrator |
| `2a.4` | Effect Tick — per-agent effect bookkeeping | — | orchestrator |
| `2a.5` | Encounter Progression — advance active encounters whose current step has elapsed | — | orchestrator |
| `2a.52` | Effect Shells — process non-step-outcome flip_table triggers | `THR-53` | orchestrator |
| `2a.55` | Strategic Projects — advance multi-tick projects and tick control degradation | — | orchestrator |
| `2a.7` | Encounter Revelations | — | orchestrator |
| `2a.6` | Encounter Visibility — generate notifications for threaded agents in encounters | — | orchestrator |
| `2a.605` | Detection Pressure — passive decay of regional rival pressure | — | orchestrator |
| `2a.62` | Ascendant Hand Filter — encounter-scoped hand partitioning | — | orchestrator |
| `2a.65` | Attention Pool — regen pool, expire tugs, generate new tugs for shaping encounters | — | orchestrator |
| `2a.78` | Apotheosis Eligibility — seed the capstone onto tier-4 mortals | — | orchestrator |
| `2a.8` | Evaluate encounter seeds planted by aftermath reactions | — | orchestrator |
| `2a.85` | Slot Cap Enforcement — deactivate overflow possessions, handle condition overflow | — | orchestrator |
| `2a.9` | Divine Premonition | — | orchestrator |
| `2a.99` | Story breath anchors | `THR-1715` | orchestrator |
| `2b` | Agent Decision — unified encounter-driven decision pipeline | — | orchestrator |
| `2b.1` | Stakes context | `THR-1727` | orchestrator |
| `2b.1a` | The chosen path | `THR-1988` | orchestrator |
| `2b.2` | Encounter Visibility, pause-mode pass | `THR-1715` | orchestrator |
| `2.34` | Companies | `THR-74` | orchestrator |
| `2.35` | Agent Movement | — | orchestrator |
| `2.352` | Army Movement | `TB-073` | orchestrator |
| `2.355` | Army Attrition | `TB-073` | orchestrator |
| `2.356` | Battle Detection | `TB-073` | orchestrator |
| `2.357` | Battle Tick | `TB-073` | orchestrator |
| `2.3575` | Lair Escalation | `M2.5` | orchestrator |
| `2.36` | Colocation Detection | — | orchestrator |
| `2.361` | Colocation Aggregation — collapse same-hex same-tick encounter storms | `THR-456` | orchestrator |
| `2.37` | Colocation Revelations | — | orchestrator |
| `2.38` | NPC Graduation ── | — | orchestrator |
| `2.4` | Sublocation Dissolution | — | orchestrator |
| `2.5` | Dilemma Detection | — | orchestrator |
| `2.55` | Dilemma Revelations | — | orchestrator |
| `2.75` | Familiarity Gain | — | orchestrator |
| `2.76` | Interaction Depth | — | orchestrator |
| `3` | Rival Actions | — | orchestrator |
| `3b` | Notable Agendas | `THR-630` | orchestrator |
| `4` | Stealth | — | orchestrator |
| `5.9` | Essence Sources | `THR-611` | orchestrator |
| `6` | Essence | — | orchestrator |
| `6.05` | Influence Maintenance | `THR-1652` | orchestrator |
| `6.1` | Control Effects | — | orchestrator |
| `6.15` | Dominion | `THR-1748` | orchestrator |
| `6.55` | Faction Reputation Decay | `TB-060` | orchestrator |
| `6.56` | Chosen Faction Powers | `THR-513` | orchestrator |
| `6.6` | Divine Influence Decay | — | orchestrator |
| `6.7` | Hidden Mark Decay | `THR-112` | orchestrator |
| `6.71` | Intelligence Reliability Decay | `THR-137` | orchestrator |
| `6.715` | Divine Proximity Importance | `THR-25` | orchestrator |
| `6.62` | Trade Route Decay | — | orchestrator |
| `6.628` | Holding income | `THR-1428` | orchestrator |
| `6.629` | Faction purse | `THR-1931` | orchestrator |
| `6.6295` | The crown | `THR-1932` | orchestrator |
| `6.625` | Condition Decay | — | orchestrator |
| `6.625b` | Companion expiry | `THR-1096` | orchestrator |
| `6.625c` | Agreement expiry | `THR-1999` | orchestrator |
| `6.626` | Mastery Trait Decay | — | orchestrator |
| `6.63` | Settlement Prosperity | — | orchestrator |
| `6.632` | Economic Traits | — | orchestrator |
| `6.634` | Reputation Traits | — | orchestrator |
| `6.635` | Settlement Tier Promotion/Demotion | — | orchestrator |
| `6.6355` | Founded places take their people | `THR-1839`, `THR-1849` | orchestrator |
| `6.636` | Settlement Genome Reassessment | — | orchestrator |
| `6.637` | Unrest — pressure toward a daily target; Restless leave, Lawless riot | `THR-1934` | orchestrator |
| `6.6372` | Paymaster guard | `THR-2026` | orchestrator |
| `6.638` | Magical Saturation | — | orchestrator |
| `6.6385` | Location Traits | `THR-790` | orchestrator |
| `6.6386` | Prayers | `THR-1935` | orchestrator |
| `6.639` | Sphere Pressure Resolution | — | orchestrator |
| `6.6391` | Dominion, after pressure | `THR-1748` | orchestrator |
| `6.6396` | Quintessence Tick | — | orchestrator |
| `6.6395` | Sphere Aggregation | — | orchestrator |
| `6.64` | Influence Tier Promotion | — | orchestrator |
| `6.65` | Gold Sublocations | — | orchestrator |
| `6.66` | Economic Chronicle | — | orchestrator |
| `6.75` | Agent Lifecycle | — | orchestrator |
| `5` | Narrative | — | orchestrator |
| `8` | Doom Expiry | — | orchestrator |
| `end` | Drift Decay — passive per-tick decay toward zero | `THR-323` | orchestrator |
| `doom` | doom | — | registry |
| `autonomous_aftermath` | autonomous_aftermath | — | registry |
| `player_receipts` | player_receipts | — | registry |
| `emitted_omen_decay` | emitted_omen_decay | — | registry |
| `planted_compulsion_decay` | planted_compulsion_decay | — | registry |
| `reputation_decay` | reputation_decay | — | registry |
| `settlement_economy` | settlement_economy | — | registry |
| `resource_stock_tiers` | resource_stock_tiers | — | registry |
| `route_events` | route_events | — | registry |
| `army_supply` | army_supply | — | registry |
| `economic_power` | economic_power | — | registry |
| `ambition_progress` | ambition_progress | — | registry |
| `faction_ambitions` | faction_ambitions | — | registry |
| `faction_actions` | faction_actions | — | registry |
| `schism_resolution` | schism_resolution | — | registry |
| `secrets_favors` | secrets_favors | — | registry |
| `clue_rumors` | clue_rumors | — | registry |
| `clue_decay` | clue_decay | — | registry |
| `ruin_quest_hooks` | ruin_quest_hooks | — | registry |
| `delve_admission` | delve_admission | — | registry |
| `delve_progression` | delve_progression | — | registry |
| `delve_emergence` | delve_emergence | — | registry |
| `pop_streams` | pop_streams | — | registry |
| `personality_origin_seed` | personality_origin_seed | — | registry |
| `personality_trait_emerge` | personality_trait_emerge | — | registry |
| `core_personality` | core_personality | — | registry |
| `mandate` | mandate | — | registry |
| `faction_succession` | faction_succession | — | registry |

## Engine modules by domain (full)

Every module under `src/engine/**` (excluding tests), clustered by sub-directory or leading token. The
completeness guarantee — if a system is coded, it is in this table. Sorted alphabetically for grep.

| Domain | Files | Tags |
|---|---|---|
| `account` (2) | `accountRecord.ts`, `accountStore.ts` | `THR-1773`, `THR-1813` |
| `action` (2) | `actionLifecycle.ts`, `actionUnlock.ts` | `THR-501` |
| `aftermath` (1) | `aftermathWords.ts` | `THR-1004` |
| `agenda` (1) | `agendaGenerator.ts` | — |
| `agent` (10) | `agentActivity.ts`, `agentArc.ts`, `agentAttachments.ts`, `agentDetail.ts`, `agentDetection.ts`, `agentGeneration.ts`, `agentLifecycle.ts`, `agentResidence.ts`, `agentSelection.ts`, `agentValidation.ts` | `THR-1289`, `THR-1296`, `THR-1299`, `THR-1672`, `THR-1690`, `THR-719`, `THR-822` |
| `agreement` (2) | `agreementExpiry.ts`, `agreementShape.ts` | `Phase 6`, `THR-1920`, `THR-1999`, `THR-2045` |
| `alert` (1) | `alertChronicle.ts` | `THR-1828`, `THR-1875`, `THR-1896` |
| `allegiance` (1) | `allegiance.ts` | `THR-1429`, `THR-1683` |
| `ambition` (7) | `ambitionAssignment.ts`, `ambitionBoost.ts`, `ambitionLifecycle.ts`, `ambitionProse.ts`, `ambitionSelection.ts`, `ambitionShape.ts`, `ambitionTick.ts` | `THR-1277`, `THR-1285`, `THR-1779`, `THR-2279`, `THR-885` |
| `anoint` (1) | `anointSuccessor.ts` | `THR-432`, `THR-74` |
| `apotheosis` (1) | `apotheosisLines.ts` | `THR-2227` |
| `appointments` (1) | `appointments.ts` | `THR-1479` |
| `area` (1) | `areaProjection.ts` | `THR-1155` |
| `army` (5) | `armyAttrition.ts`, `armyMovement.ts`, `armyNotifications.ts`, `armySpawning.ts`, `armySupply.ts` | `Phase 1`, `Phase 2`, `TB-073`, `THR-1564`, `THR-1580`, `THR-626` |
| `artifact` (1) | `artifactTraits.ts` | `THR-1521` |
| `ascendant` (9) | `ascendant.ts`, `ascendantBeat.ts`, `ascendantBeatSeeding.ts`, `ascendantBuffs.ts`, `ascendantExpression.ts`, `ascendantFeedback.ts`, `ascendantLens.ts`, `ascendantPrimitives.ts`, `ascendantTray.ts` | `THR-1213`, `THR-1318`, `THR-184`, `THR-416`, `THR-500`, `THR-503`, `THR-508`, `THR-509`, `THR-517`, `THR-520` |
| `aspects` (1) | `aspects.ts` | `THR-2234`, `THR-479` |
| `attachment` (5) | `attachmentSlotResolver.ts`, `attachmentTemplateDetail.ts`, `attachmentTemplateIndex.ts`, `attachmentTierAdvancement.ts`, `attachmentTooltip.ts` | `THR-1120`, `THR-1122`, `THR-718`, `THR-719`, `THR-723`, `THR-784`, `THR-974`, `THR-996`, `THR-997` |
| `attention` (3) | `attentionCadence.ts`, `attentionPool.ts`, `attentionTier.ts` | `THR-1715` |
| `avatar` (1) | `avatarMove.ts` | — |
| `backstory` (2) | `backstoryGenerator.ts`, `backstoryResolvers.ts` | — |
| `balance` (4) | `balanceEvaluator.ts`, `balanceSummary.ts`, `balanceTargets.ts`, `balanceTelemetry.ts` | `Phase 1` |
| `battle` (4) | `battleAftermath.ts`, `battleRecord.ts`, `battleResolution.ts`, `battleSpotlights.ts` | `Phase 3`, `Phase 4`, `Phase 5`, `TB-073`, `THR-1528` |
| `beat` (1) | `beatGrantsHeld.ts` | `THR-1747` |
| `binding` (9) | `binding/applyBinding.ts`, `binding/binder.ts`, `binding/bindingRegistry.ts`, `binding/creationEffects.ts`, `binding/encounterBinderContext.ts`, `binding/mintInhabitant.ts`, `binding/remoteAnchor.ts`, `binding/roleCensus.ts`, `binding/undertakingBindPass.ts` | `THR-1289`, `THR-1290`, `THR-1292`, `THR-1296`, `THR-1305` |
| `bond` (1) | `bondTestVoice.ts` | `THR-2057` |
| `broken` (1) | `brokenState.ts` | `THR-773` |
| `calling` (1) | `calling.ts` | `THR-1281`, `THR-1299` |
| `capability` (1) | `capabilityGrowth.ts` | — |
| `cast` (4) | `castChannel.ts`, `castEconomyReceipt.ts`, `castInfluenceDrift.ts`, `castTargetChanges.ts` | `THR-1606`, `THR-1651`, `THR-1683`, `THR-1968` |
| `caster` (1) | `casterIdentity.ts` | `THR-1229`, `THR-1230`, `THR-1571` |
| `chapter` (1) | `chapterArchive.ts` | `THR-603` |
| `chosen` (1) | `chosenFactionPowers.ts` | `THR-509`, `THR-513` |
| `chronicle` (2) | `chronicle.ts`, `chronicleGrowth.ts` | `THR-1986`, `THR-21` |
| `clearance` (1) | `clearanceGate.ts` | — |
| `climax` (1) | `climaxFit.ts` | `THR-2204`, `THR-2227` |
| `coastline` (1) | `coastline.ts` | — |
| `companions` (1) | `companions.ts` | `THR-1096` |
| `complication` (2) | `complicationEffects.ts`, `complicationSelection.ts` | `THR-20`, `THR-2255` |
| `condition` (2) | `conditionDecay.ts`, `conditionOverflow.ts` | `THR-1143`, `THR-761` |
| `content` (6) | `contentCatalogView.ts`, `contentEntryResolver.ts`, `contentPageGenerator.ts`, `contentPageResolvers.ts`, `contentQuery.ts`, `contentQueryBearer.ts` | `THR-1481`, `THR-1482`, `THR-1485`, `THR-1486`, `THR-1487`, `THR-1491`, `THR-1520`, `THR-1876`, `THR-786` |
| `content-eval` (6) | `content-eval/collectAuthoredProse.ts`, `content-eval/detectors.ts`, `content-eval/proseQualityScore.ts`, `content-eval/registerCompliance.ts`, `content-eval/surfaceFragmentReport.ts`, `content-eval/unreachableActions.ts` | `THR-472`, `THR-490`, `THR-501`, `THR-523`, `THR-573`, `THR-609`, `THR-659` |
| `contentcensus` (5) | `contentCensus/adapters.ts`, `contentCensus/constants.ts`, `contentCensus/index.ts`, `contentCensus/matrix.ts`, `contentCensus/types.ts` | — |
| `contestation` (1) | `contestation.ts` | `Phase 3`, `THR-731` |
| `context` (1) | `contextBuilder.ts` | — |
| `control` (1) | `controlEffectSpawn.ts` | `Phase 1`, `Phase 2`, `THR-518` |
| `core` (2) | `core/coreConstants.ts`, `core/coreMechanics.ts` | `THR-542`, `THR-544` |
| `cosmology` (1) | `cosmology.ts` | — |
| `crossroads` (4) | `crossroads.ts`, `crossroadsActions.ts`, `crossroadsDecision.ts`, `crossroadsNames.ts` | `THR-1783`, `THR-1852`, `THR-1926` |
| `crown` (9) | `crown.ts`, `crown/brokeredOath.ts`, `crown/crownView.ts`, `crown/eligibility.ts`, `crown/fealtySentences.ts`, `crown/loyaltyTrend.ts`, `crown/offer.ts`, `crown/types.ts`, `crown/wages.ts` | `THR-1917`, `THR-1932`, `THR-1934`, `THR-1939`, `THR-1944`, `THR-1974`, `THR-2051`, `THR-2170` |
| `cultural` (4) | `culturalGravity.ts`, `culturalProse.ts`, `culturalTension.ts`, `culturalTraits.ts` | `THR-1798` |
| `culture` (5) | `cultureFlag.ts`, `cultureFoundationPair.ts`, `cultureGenerator.ts`, `cultureMores.ts`, `culturePhonetics.ts` | `M20`, `M30`, `M50`, `M70`, `THR-15`, `THR-1623` |
| `curator` (1) | `curator.ts` | `THR-1218` |
| `cycle` (1) | `cycleEnd.ts` | — |
| `death` (1) | `deathSiteHaunting.ts` | `THR-1528`, `THR-1574`, `THR-1925` |
| `debt` (1) | `debtSettle.ts` | `THR-2023` |
| `debug` (8) | `debugAgentResolver.ts`, `debugCommands.ts`, `debugEncounterTools.ts`, `debugGeneratedRewardPin.ts`, `debugOutcomePin.ts`, `debugTickBatch.ts`, `debugVisibilityOverride.ts`, `debugWorldSpawnTools.ts` | `THR-1030`, `THR-1032`, `THR-1433`, `THR-1626`, `THR-689`, `THR-878` |
| `decay` (1) | `decayCurve.ts` | — |
| `decision` (2) | `decisionBoard.ts`, `decisionTier.ts` | `THR-1292`, `THR-1329`, `THR-1348`, `THR-1349` |
| `delivery` (2) | `delivery.ts`, `deliveryBeatAdapter.ts` | `THR-1650`, `THR-452`, `THR-506` |
| `depression` (2) | `depressionFilling.ts`, `depressionLakes.ts` | — |
| `derive` (1) | `deriveLocationActivities.ts` | — |
| `descent` (1) | `descent.ts` | `THR-1658` |
| `detail` (2) | `detailPageGenerator.ts`, `detailPageResolvers.ts` | — |
| `digest` (1) | `digestBuffer.ts` | `THR-2055` |
| `disposition` (1) | `disposition.ts` | — |
| `distance` (1) | `distanceMatrix.ts` | `THR-1183`, `THR-1346` |
| `divine` (1) | `divineAttention.ts` | — |
| `division` (1) | `divisionRule.ts` | `THR-1398`, `THR-1403` |
| `domain` (1) | `domainCapability.ts` | `TB-056`, `THR-1580`, `THR-1581` |
| `dominion` (3) | `dominion.ts`, `dominionProjection.ts`, `dominionViewModels.ts` | `THR-1748`, `THR-1750`, `THR-1822` |
| `doom` (5) | `doomArchetypeSelection.ts`, `doomClock.ts`, `doomFeedProse.ts`, `doomFeedings.ts`, `doomIdentityMilestones.ts` | `THR-1774`, `THR-2255` |
| `dream` (1) | `dream.ts` | — |
| `echo` (1) | `echo.ts` | — |
| `economic` (2) | `economicChronicle.ts`, `economicContext.ts` | `THR-725` |
| `economy` (1) | `economyShift.ts` | `THR-1931`, `THR-1953`, `THR-2046` |
| `effect` (6) | `effectAura.ts`, `effectExecutors.ts`, `effectResolver.ts`, `effectScope.ts`, `effectShellRuntime.ts`, `effectTick.ts` | `Phase 2`, `THR-53` |
| `effects` (18) | `effects/actionTrigger.ts`, `effects/actionTriggerPayloads.ts`, `effects/actorClassification.ts`, `effects/castRelocation.ts`, `effects/conditionApplier.ts`, `effects/conditionProxyEvents.ts`, `effects/consumableCharges.ts`, `effects/effectEventDispatch.ts`, `effects/effectEvents.ts`, `effects/effectOverlayStore.ts`, `effects/effectPredicates.ts`, `effects/effectQueries.ts`, `effects/effectSuppression.ts`, `effects/effectWalker.ts`, `effects/index.ts`, `effects/reactiveWindow.ts`, `effects/resourceDelta.ts`, `effects/ruleOverrideConsumers.ts` | `Phase 3`, `Phase 5`, `TB-104`, `THR-1239`, `THR-1240`, `THR-1241`, `THR-1242`, `THR-1244`, `THR-1257`, `THR-1539`, `THR-1542`, `THR-1568`, `THR-1571`, `THR-1697`, `THR-719`, `THR-761` |
| `elder` (1) | `elderEssenceReward.ts` | `TB-043`, `THR-153`, `THR-1753` |
| `embargo` (1) | `embargo.ts` | `THR-1955` |
| `encounter` (19) | `encounter-contract-adapter.ts`, `encounter.ts`, `encounter/branchingConstants.ts`, `encounter/branchingCurator.ts`, `encounterAftermath.ts`, `encounterAwareness.ts`, `encounterCache.ts`, `encounterChains.ts`, `encounterChoiceMemory.ts`, `encounterEventNode.ts`, `encounterFilterPipeline.ts`, `encounterLogExporter.ts`, `encounterRuntime.ts`, `encounterScoring.ts`, `encounterSeeding.ts`, `encounterSupportBundle.ts`, `encounterSurface.ts`, `encounterTimeline.ts`, `encounterVisibility.ts` | `Phase 4`, `TB-035`, `TB-077`, `THR-1123`, `THR-1488`, `THR-1580`, `THR-1715`, `THR-1982`, `THR-2279`, `THR-452`, `THR-465`, `THR-475`, `THR-697`, `THR-924` |
| `encounters` (15) | `encounters/branchDecision.ts`, `encounters/dealHand.ts`, `encounters/detectionPressure.ts`, `encounters/driftAccumulator.ts`, `encounters/encounterTemplateGraph.ts`, `encounters/handFilter.ts`, `encounters/motiveClassifier.ts`, `encounters/nudgeDispatch.ts`, `encounters/nudges.ts`, `encounters/outcomeForecast.ts`, `encounters/placeGating.ts`, `encounters/poleLean.ts`, `encounters/reactionChooser.ts`, `encounters/stakesLine.ts`, `encounters/stepFactorLines.ts` | `THR-1247`, `THR-1432`, `THR-1727`, `THR-327`, `THR-528`, `THR-530`, `THR-631`, `THR-773`, `THR-883`, `THR-885`, `THR-887`, `THR-892`, `THR-894`, `THR-898`, `THR-963`, `THR-972` |
| `engagement` (1) | `engagementWindow.ts` | `THR-1582` |
| `engine` (1) | `engineEffectRegistry.ts` | `THR-604`, `THR-996` |
| `essence` (7) | `essenceEarned.ts`, `essenceEconomyBridge.ts`, `essenceIncome.ts`, `essenceMovement.ts`, `essenceSourceSeeding.ts`, `essenceSourceWrite.ts`, `essenceSources.ts` | `THR-1180`, `THR-1713`, `THR-1935`, `THR-611`, `THR-615`, `THR-618` |
| `event` (1) | `eventAggregation.ts` | `THR-456` |
| `exploration` (1) | `explorationHooks.ts` | `THR-1621`, `THR-2021` |
| `faction` (20) | `factionAmbitions.ts`, `factionAwareness.ts`, `factionBounties.ts`, `factionCommissions.ts`, `factionEncounterBinding.ts`, `factionGovernanceVerbs.ts`, `factionMemberWork.ts`, `factionMembership.ts`, `factionMetaScope.ts`, `factionNameSubstitution.ts`, `factionNetwork.ts`, `factionOutcome.ts`, `factionPurse.ts`, `factionQuestGeneration.ts`, `factionRankBonus.ts`, `factionReputation.ts`, `factionSeeding.ts`, `factionSplinter.ts`, `factionSuccessionOps.ts`, `factionTopology.ts` | `Phase 0`, `Phase 1`, `Phase 2`, `Phase 3`, `Phase 4`, `TB-061`, `TB-073`, `THR-1144`, `THR-1155`, `THR-1211`, `THR-1430`, `THR-1438`, `THR-1454`, `THR-1708`, `THR-1867`, `THR-1931`, `THR-1957`, `THR-2042`, `THR-2072`, `THR-2096`, `THR-400`, `THR-430`, `THR-810`, `THR-814` |
| `factionpurse` (5) | `factionPurse/income.ts`, `factionPurse/means.ts`, `factionPurse/purseSentences.ts`, `factionPurse/townGuild.ts`, `factionPurse/upkeep.ts` | `THR-1867`, `THR-1931`, `THR-1932`, `THR-2077` |
| `failure` (1) | `failureStoryArtifact.ts` | `THR-470`, `THR-571` |
| `familiarity` (1) | `familiarity.ts` | — |
| `fights` (17) | `fights/bountyCollect.ts`, `fights/calibrationCardPins.ts`, `fights/fightAdvantages.ts`, `fights/fightAllies.ts`, `fights/fightClock.ts`, `fights/fightEnding.ts`, `fights/fightEvents.ts`, `fights/fightForks.ts`, `fights/fightHarm.ts`, `fights/fightOutcome.ts`, `fights/fightParticipants.ts`, `fights/fightRecord.ts`, `fights/fightState.ts`, `fights/fightStepInputs.ts`, `fights/grudgeDuelTrigger.ts`, `fights/opponentCard.ts`, `fights/opposedRoll.ts` | `THR-1261`, `THR-1264`, `THR-1267`, `THR-1271`, `THR-1528`, `THR-1530`, `THR-1531`, `THR-1532`, `THR-1535`, `THR-1537`, `THR-1538`, `THR-1539`, `THR-1540`, `THR-1541`, `THR-1543`, `THR-1548`, `THR-1549`, `THR-1556`, `THR-1558`, `THR-1574`, `THR-1581`, `THR-1628`, `THR-2072` |
| `first` (4) | `firstMark.ts`, `firstPath.ts`, `firstPathRoad.ts`, `firstTrade.ts` | `THR-1644`, `THR-1755`, `THR-1982`, `THR-1988`, `THR-2200`, `THR-2214` |
| `followed` (1) | `followedAgents.ts` | `THR-1292`, `THR-1299` |
| `force` (1) | `forceField.ts` | — |
| `foreshadowing` (10) | `foreshadowing/attributeRecentInterventions.ts`, `foreshadowing/composeGeneric.ts`, `foreshadowing/composeReceipt.ts`, `foreshadowing/constants.ts`, `foreshadowing/encounterForeshadowing.ts`, `foreshadowing/genericFallback.ts`, `foreshadowing/motiveReceipt.ts`, `foreshadowing/realizer.ts`, `foreshadowing/receiptRead.ts`, `foreshadowing/types.ts` | `Phase 1`, `Phase 3`, `THR-1857`, `THR-389`, `THR-631`, `THR-640`, `THR-642` |
| `founding` (2) | `foundingPatron.ts`, `foundingSite.ts` | `THR-1308`, `THR-1937`, `THR-2006`, `THR-2008` |
| `fragment` (1) | `fragmentResolution.ts` | `THR-1635`, `THR-475`, `THR-573` |
| `game` (1) | `gameInit.ts` | — |
| `god` (2) | `godCardProgressionCheck.ts`, `godProgression.ts` | `THR-1765`, `THR-1794`, `THR-1811`, `THR-2089` |
| `gods` (1) | `godsStake.ts` | `THR-1969` |
| `graph` (5) | `graph.ts`, `graphConditions.ts`, `graphOpExecutor.ts`, `graphQueries.ts`, `graphUtils.ts` | `THR-1297`, `THR-1631`, `THR-1967`, `THR-2277`, `THR-786` |
| `grievance` (4) | `grievance/covetRivalry.ts`, `grievance/grievanceLifecycle.ts`, `grievance/grudgeEdge.ts`, `grievance/undertakingOutcomeNode.ts` | `THR-1298`, `THR-1348`, `THR-1388`, `THR-1437`, `THR-731` |
| `group` (1) | `groupShape.ts` | `THR-1297` |
| `groups` (16) | `groups/bandOpposition.ts`, `groups/bandSpawner.ts`, `groups/groupCohesion.ts`, `groups/groupCommand.ts`, `groups/groupDissolution.ts`, `groups/groupEligibility.ts`, `groups/groupFormation.ts`, `groups/groupFray.ts`, `groups/groupMovement.ts`, `groups/groupNames.ts`, `groups/groupParting.ts`, `groups/groupQueries.ts`, `groups/groupResolution.ts`, `groups/groupReunion.ts`, `groups/groupSeeking.ts`, `groups/phaseGroups.ts` | `TB-044`, `THR-1174`, `THR-1297`, `THR-1438`, `THR-731`, `THR-732`, `THR-74` |
| `guild` (2) | `guildJoinFunnel.ts`, `guildSeeding.ts` | `THR-1632`, `THR-1640` |
| `hex` (7) | `hexActionBridge.ts`, `hexActorIndex.ts`, `hexGrid.ts`, `hexMovementPath.ts`, `hexPressureTarget.ts`, `hexRegion.ts`, `hexZoom.ts` | `TB-046`, `THR-1183`, `THR-1616`, `THR-1857`, `THR-188`, `THR-2087` |
| `hidden` (2) | `hiddenMarkProse.ts`, `hiddenMarks.ts` | `THR-132` |
| `historical` (1) | `historicalCulture.ts` | — |
| `hold` (1) | `holdStanding.ts` | `THR-1211`, `THR-1448` |
| `holding` (1) | `holdingIncome.ts` | `THR-1428`, `THR-1931`, `THR-822` |
| `holdings` (1) | `holdings.ts` | `THR-1297` |
| `idle` (1) | `idleBehavior.ts` | — |
| `incident` (2) | `incidentBundle.ts`, `incidentRecorder.ts` | `THR-1134` |
| `influence` (1) | `influence.ts` | — |
| `insider` (1) | `insiderBeatDetection.ts` | — |
| `intelligence` (1) | `intelligence.ts` | `THR-113`, `THR-140` |
| `intention` (1) | `intentionReading.ts` | `THR-1404`, `THR-1433` |
| `intervention` (2) | `interventionEffects.ts`, `interventionStanceWords.ts` | `THR-1048`, `THR-772` |
| `itemgenerator` (10) | `itemGenerator/describeItem.ts`, `itemGenerator/generateItem.ts`, `itemGenerator/mintGeneratedItem.ts`, `itemGenerator/readBack.ts`, `itemGenerator/reviewBatch.ts`, `itemGenerator/reviewWorld.ts`, `itemGenerator/rewardMinting.ts`, `itemGenerator/types.ts`, `itemGenerator/validateGeneratedItem.ts`, `itemGenerator/worldContext.ts` | `THR-1155`, `THR-1235`, `THR-1236`, `THR-1528`, `THR-1570`, `THR-1626`, `THR-1637` |
| `journey` (1) | `journeyEngine.ts` | `Phase 2`, `TB-035` |
| `kpi` (4) | `kpi/branchingDistance.ts`, `kpi/engagementKpi.ts`, `kpi/gameplayKpi.ts`, `kpi/kpiConstants.ts` | `THR-1578`, `THR-1740`, `THR-452`, `THR-457`, `THR-571` |
| `lair` (3) | `lairClearing.ts`, `lairEscalation.ts`, `lairSeeding.ts` | `M2.5`, `Phase 2`, `THR-1319` |
| `lake` (1) | `lakeOutflow.ts` | — |
| `larder` (1) | `larderSeeds.ts` | `THR-2040` |
| `leverage` (1) | `leverageOps.ts` | `THR-1439` |
| `location` (1) | `locationTraitBonus.ts` | `THR-1481`, `THR-790` |
| `luck` (1) | `luck.ts` | — |
| `mandate` (5) | `mandate.ts`, `mandateGenerator.ts`, `mandateLedger.ts`, `mandateMilestoneProse.ts`, `mandateNamed.ts` | `THR-1197`, `THR-1198`, `THR-1618`, `THR-1935`, `THR-2081`, `THR-2090`, `THR-2262`, `THR-2265` |
| `meeting` (2) | `meetingEncounter.ts`, `meetingFateLine.ts` | `THR-1213`, `THR-1714` |
| `mentorship` (2) | `mentorshipOutcomes.ts`, `mentorshipUndertaking.ts` | `THR-1292`, `THR-75` |
| `modifiers` (1) | `modifiers.ts` | — |
| `monster` (1) | `monsterFactionSeed.ts` | — |
| `monsters` (9) | `monsters/huntReport.ts`, `monsters/hunts.ts`, `monsters/innatePower.ts`, `monsters/isMonster.ts`, `monsters/lairArrivalTrigger.ts`, `monsters/listMonsters.ts`, `monsters/liveMonster.ts`, `monsters/monsterCard.ts`, `monsters/monsterFelling.ts` | `M1`, `M3`, `M4`, `THR-1267`, `THR-1319`, `THR-1544`, `THR-1545`, `THR-1546`, `THR-1547`, `THR-1560`, `THR-1671`, `THR-1682`, `THR-1698` |
| `mortal` (1) | `mortalMeans.ts` | `THR-1936` |
| `movement` (3) | `movementCandidates.ts`, `movementCost.ts`, `movementExecution.ts` | `THR-1143`, `THR-2291` |
| `naming` (2) | `naming/lairNames.ts`, `naming/workNames.ts` | `THR-1291`, `THR-1297`, `THR-1312` |
| `narrative` (2) | `narrative-constants.ts`, `narrative.ts` | — |
| `nearest` (1) | `nearestSettlement.ts` | `THR-1549`, `THR-1792` |
| `notable` (1) | `notableAgendas.ts` | `THR-225`, `THR-630`, `THR-66` |
| `notification` (3) | `notificationRouter.ts`, `notificationThreadingGate.ts`, `notificationVisibilityFilter.ts` | `THR-1875`, `THR-666`, `THR-667` |
| `npc` (2) | `npcGraduation.ts`, `npcSeeding.ts` | — |
| `nudge` (2) | `nudgeCardRepertoire.ts`, `nudgeGrantLiveness.ts` | `THR-1248`, `THR-791`, `THR-844`, `THR-885`, `THR-887` |
| `opening` (2) | `openingColoration.ts`, `openingReveal.ts` | `THR-1635`, `THR-1648`, `THR-1837`, `THR-2060` |
| `orchestrator` (4) | `orchestrator.ts`, `orchestrator/phaseAscendantHandFilter.ts`, `orchestrator/phaseDetectionPressure.ts`, `orchestrator/phaseDriftDecay.ts` | `THR-528` |
| `outcome` (1) | `outcomeConsequences.ts` | `Phase 6` |
| `pacing` (1) | `pacingGovernor.ts` | — |
| `pathfinding` (1) | `pathfinding.ts` | `THR-1389` |
| `personality` (2) | `personality/originBaseline.ts`, `personality/originConstants.ts` | `THR-539`, `THR-561` |
| `phase` (41) | `phaseAgentDecision.ts`, `phaseAscendantProgression.ts`, `phaseAttention.ts`, `phaseColocationDetection.ts`, `phaseComposition.ts`, `phaseControlEffects.ts`, `phaseDivinePremonition.ts`, `phaseDominion.ts`, `phaseDoom.ts`, `phaseEconomicChronicle.ts`, `phaseEconomicTraits.ts`, `phaseEffectShells.ts`, `phaseEssenceSources.ts`, `phaseFactionActions.ts`, `phaseFactionSuccession.ts`, `phaseHexState.ts`, `phaseHiddenMarkDecay.ts`, `phaseInfluenceMaintenance.ts`, `phaseIntelligenceDecay.ts`, `phaseInteractionDepth.ts`, `phaseLocationTraits.ts`, `phaseMagicalSaturation.ts`, `phaseMandate.ts`, `phaseMovement.ts`, `phaseOmenAgenda.ts`, `phaseProsperity.ts`, `phaseQuintessence.ts`, `phaseRegistry.ts`, `phaseReputationDecay.ts`, `phaseReputationTraits.ts`, `phaseSchismResolution.ts`, `phaseSecretsFavors.ts`, `phaseSettlementPromotion.ts`, `phaseSettlementReassessment.ts`, `phaseSlotCaps.ts`, `phaseSphereAggregation.ts`, `phaseSpherePressure.ts`, `phaseStrategicProjects.ts`, `phaseSublocations.ts`, `phaseTradeRouteDecay.ts`, `phaseUnrest.ts` | `Phase 1`, `Phase 12`, `Phase 2`, `Phase 4`, `Phase 6`, `Phase 7`, `TB-045`, `TB-075`, `THR-1206`, `THR-1292`, `THR-132`, `THR-1320`, `THR-137`, `THR-1528`, `THR-1530`, `THR-1539`, `THR-1558`, `THR-1580`, `THR-1636`, `THR-1645`, `THR-1652`, `THR-1748`, `THR-1762`, `THR-1763`, `THR-19`, `THR-1923`, `THR-1934`, `THR-1957`, `THR-238`, `THR-30`, `THR-430`, `THR-432`, `THR-469`, `THR-481`, `THR-53`, `THR-611`, `THR-613`, `THR-618`, `THR-790` |
| `phases` (29) | `phases/ambitionProgress.ts`, `phases/armySupply.ts`, `phases/clueDecay.ts`, `phases/clueRumors.ts`, `phases/corePersonality.ts`, `phases/delveAdmission.ts`, `phases/delveEmergence.ts`, `phases/delveProgression.ts`, `phases/doom.ts`, `phases/economicPower.ts`, `phases/emittedOmenDecay.ts`, `phases/factionActions.ts`, `phases/factionAmbitions.ts`, `phases/factionSuccession.ts`, `phases/index.ts`, `phases/mandate.ts`, `phases/personalityOriginSeed.ts`, `phases/personalityTraitEmerge.ts`, `phases/phaseAutonomousAftermath.ts`, `phases/plantedCompulsionDecay.ts`, `phases/popStreams.ts`, `phases/regionalMonopolies.ts`, `phases/reputationDecay.ts`, `phases/resourceStockTiers.ts`, `phases/routeEvents.ts`, `phases/ruinQuestHooks.ts`, `phases/schismResolution.ts`, `phases/secretsFavors.ts`, `phases/settlementEconomy.ts` | `THR-1506`, `THR-1923`, `THR-1955`, `THR-238`, `THR-430`, `THR-432`, `THR-527`, `THR-530`, `THR-539`, `THR-542`, `THR-544`, `THR-559`, `THR-561`, `THR-615`, `THR-617`, `THR-626`, `THR-669`, `THR-686`, `THR-815`, `THR-886` |
| `pilgrim` (1) | `pilgrimWays.ts` | `THR-1632`, `THR-1660` |
| `place` (1) | `placeConditions.ts` | `THR-1143`, `THR-1910`, `THR-790` |
| `planner` (1) | `plannerForecast.ts` | `Phase 4` |
| `planted` (1) | `plantedCompulsion.ts` | `THR-886` |
| `player` (5) | `playerActs.ts`, `playerCastDispatch.ts`, `playerCastReadout.ts`, `playerReceipts.ts`, `playerStepHold.ts` | `Phase 1`, `THR-1581`, `THR-1647`, `THR-1730`, `THR-2052`, `THR-2140`, `THR-2174`, `THR-2178`, `THR-727`, `THR-739`, `THR-998` |
| `portfolio` (1) | `portfolioManager.ts` | — |
| `prayers` (1) | `prayers.ts` | `THR-1935` |
| `premonition` (3) | `premonitionActions.ts`, `premonitionCompulsion.ts`, `premonitionSteer.ts` | `THR-1781`, `THR-1783` |
| `profile` (1) | `profileGenerator.ts` | `THR-872` |
| `prose` (5) | `proseComposer.ts`, `proseEnrichment.ts`, `proseGenerator.ts`, `proseResolvers.ts`, `proseSelection.ts` | `Phase 5`, `TB-035`, `THR-1522`, `THR-1545`, `THR-1656`, `THR-1810`, `THR-1982`, `THR-456` |
| `quest` (1) | `questVisibility.ts` | `TB-061` |
| `quintessence` (1) | `quintessenceActions.ts` | `Phase 2`, `Phase 3` |
| `race` (1) | `raceForecast.ts` | `THR-2251`, `THR-2254` |
| `rarity` (2) | `rarity.ts`, `raritySeeding.ts` | — |
| `reach` (2) | `reachPractice.ts`, `reachSignatureMarkers.ts` | `THR-1811`, `THR-550`, `THR-551`, `THR-552`, `THR-554`, `THR-613` |
| `realm` (4) | `realmBorderMap.ts`, `realmHolder.ts`, `realmProjection.ts`, `realmSeat.ts` | `THR-1155`, `THR-1955` |
| `region` (5) | `regionDetection.ts`, `regionLabels.ts`, `regionNaming.ts`, `regionPolitical.ts`, `regionTypes.ts` | `THR-1155` |
| `regional` (1) | `regionalMonopoly.ts` | `THR-1955` |
| `rekindle` (1) | `rekindleThread.ts` | `THR-605`, `THR-773` |
| `relocation` (1) | `relocationIntent.ts` | `THR-1141`, `THR-1142`, `THR-74` |
| `remembrance` (1) | `remembrance.ts` | — |
| `reputation` (3) | `reputation.ts`, `reputationAftermathFold.ts`, `reputationWalk.ts` | `THR-1206`, `THR-1467`, `THR-1789` |
| `resolution` (4) | `resolution.ts`, `resolutionModifiers.ts`, `resolutionScaleAdjust.ts`, `resolutionService.ts` | `Phase 2`, `THR-1581`, `THR-1627`, `THR-451`, `THR-571`, `THR-827` |
| `resolved` (1) | `resolvedActionRetention.ts` | `THR-1777` |
| `resource` (2) | `resourceEconomy.ts`, `resourceSeeding.ts` | `THR-615` |
| `restless` (1) | `restlessRoad.ts` | `THR-1218`, `THR-1959` |
| `retinue` (1) | `retinue.ts` | — |
| `return` (1) | `returnEngine.ts` | `Phase 3`, `TB-035` |
| `revelation` (3) | `revelationEmitter.ts`, `revelationHooks.ts`, `revelationResolver.ts` | `TB-043`, `THR-398` |
| `reward` (2) | `rewardHistory.ts`, `rewardPool.ts` | `THR-1096`, `THR-1241`, `THR-1997` |
| `rival` (4) | `rival.ts`, `rivalInfluenceMarkers.ts`, `rivalRebuke.ts`, `rivalSourceContestation.ts` | `THR-2209`, `THR-611`, `THR-621`, `THR-66`, `THR-829` |
| `river` (1) | `riverGeneration.ts` | — |
| `road` (1) | `roadNetwork.ts` | `THR-1394` |
| `ruins` (13) | `ruins/clueLifecycle.ts`, `ruins/clueRumors.ts`, `ruins/constants.ts`, `ruins/delveRoad.ts`, `ruins/delveTypes.ts`, `ruins/delveVariant.ts`, `ruins/elderRuinSeeding.ts`, `ruins/guildPostings.ts`, `ruins/leadVisit.ts`, `ruins/perceiveRelay.ts`, `ruins/placeOfPowerStreams.ts`, `ruins/questHooks.ts`, `ruins/ruinTransformation.ts` | `THR-1026`, `THR-149`, `THR-150`, `THR-1506`, `THR-151`, `THR-152`, `THR-153`, `THR-156`, `THR-1560`, `THR-1664`, `THR-1696`, `THR-1702`, `THR-1910`, `THR-818` |
| `scaled` (1) | `scaledForecast.ts` | `THR-1535`, `THR-1543` |
| `scene` (3) | `sceneHere.ts`, `sceneRealm.ts`, `sceneSentinels.ts` | `THR-1025`, `THR-1110`, `THR-1143`, `THR-1144`, `THR-1175`, `THR-1446`, `THR-1462`, `THR-1499` |
| `schism` (1) | `schismPlant.ts` | `THR-430` |
| `scry` (1) | `scry.ts` | — |
| `secret` (1) | `secretGeneration.ts` | `THR-30` |
| `secrets` (2) | `secretsFavorsConsequences.ts`, `secretsFromResolution.ts` | `THR-30`, `THR-724` |
| `seed` (4) | `seedAttachments.ts`, `seedEchoes.ts`, `seedLivingWorld.ts`, `seedOnlySequels.ts` | `THR-1435`, `THR-1437`, `THR-1526`, `THR-1630`, `THR-1654`, `THR-1813`, `THR-1843` |
| `settlement` (1) | `settlementNotable.ts` | `THR-1630`, `THR-1655` |
| `settlementeconomy` (9) | `settlementEconomy/building.ts`, `settlementEconomy/describe.ts`, `settlementEconomy/growth.ts`, `settlementEconomy/land.ts`, `settlementEconomy/measures.ts`, `settlementEconomy/seat.ts`, `settlementEconomy/shocks.ts`, `settlementEconomy/surplusRoutes.ts`, `settlementEconomy/tier.ts` | `THR-1636`, `THR-1866`, `THR-1923` |
| `settlementgenome` (11) | `settlementGenome/archetypes.ts`, `settlementGenome/constants.ts`, `settlementGenome/cultureBaseline.ts`, `settlementGenome/index.ts`, `settlementGenome/infrastructure.ts`, `settlementGenome/materialize.ts`, `settlementGenome/reachMenu.ts`, `settlementGenome/runGenome.ts`, `settlementGenome/sphereMenu.ts`, `settlementGenome/types.ts`, `settlementGenome/vitality.ts` | `THR-1344`, `THR-1857` |
| `siege` (1) | `siegeResolution.ts` | `Phase 4`, `TB-073` |
| `simulation` (2) | `simulation.ts`, `simulationRuntime.ts` | `TB-086`, `TB-087` |
| `social` (3) | `socialCounterArgument.ts`, `socialEncounterGeneration.ts`, `socialLeverage.ts` | `THR-1562`, `THR-1580` |
| `spell` (3) | `spellActivation.ts`, `spellCasting.ts`, `spellGrant.ts` | `THR-1231`, `THR-1571`, `THR-1572`, `THR-1672` |
| `spellgenerator` (10) | `spellGenerator/casterTradition.ts`, `spellGenerator/describeSpell.ts`, `spellGenerator/generateSpell.ts`, `spellGenerator/libraryRead.ts`, `spellGenerator/notice.ts`, `spellGenerator/readBack.ts`, `spellGenerator/spellLibrary.ts`, `spellGenerator/traditionCatalog.ts`, `spellGenerator/types.ts`, `spellGenerator/validateGeneratedSpell.ts` | `THR-1230`, `THR-1232`, `THR-1572`, `THR-1672` |
| `sphere` (3) | `sphereAffinity.ts`, `spherePoints.ts`, `sphereScaling.ts` | `THR-1749` |
| `spotlight` (1) | `spotlightPull.ts` | `THR-1329`, `THR-1348` |
| `step` (2) | `stepCast.ts`, `stepResolutionCore.ts` | `THR-1292`, `THR-1670` |
| `strategic` (7) | `strategicActionCandidates.ts`, `strategicActionLifecycle.ts`, `strategicActionScoring.ts`, `strategicGraphOps.ts`, `strategicKindReachability.ts`, `strategicPresentation.ts`, `strategicTelemetry.ts` | `THR-1309`, `THR-1329` |
| `subject` (1) | `subjectVerbAgreement.ts` | `THR-1857` |
| `sublocation` (2) | `sublocation.ts`, `sublocationShape.ts` | `THR-1177`, `THR-1183`, `THR-1193` |
| `support` (1) | `supportRoleWords.ts` | `THR-1041` |
| `survey` (1) | `surveyProseComposer.ts` | `THR-415` |
| `target` (3) | `targetActions.ts`, `targetContextBuilders.ts`, `targetTierScaling.ts` | `THR-1073`, `THR-1100`, `THR-1700`, `THR-996` |
| `taxonomy` (1) | `taxonomy.ts` | — |
| `temporal` (1) | `temporal.ts` | `THR-1452` |
| `terrain` (1) | `terrain.ts` | — |
| `thread` (1) | `threadDigest.ts` | — |
| `threaded` (1) | `threadedChapters.ts` | `THR-1604`, `THR-1715`, `THR-1893`, `THR-603` |
| `threading` (2) | `threadingRite.ts`, `threadingRiteQueue.ts` | `THR-1644` |
| `threat` (1) | `threatRating.ts` | — |
| `tick` (1) | `tickHealthMonitor.ts` | — |
| `tier` (1) | `tierPromotion.ts` | — |
| `tooltip` (1) | `tooltipResolver.ts` | `THR-1159`, `THR-1172`, `THR-1486`, `THR-1551`, `THR-1553`, `THR-1923` |
| `town` (1) | `townPressureTarget.ts` | `THR-2094` |
| `trace` (1) | `traceBuffer.ts` | `THR-1514` |
| `trade` (3) | `tradeRoute.ts`, `tradeRouteMarkers.ts`, `tradeRouteOps.ts` | `Phase 1`, `THR-1188`, `THR-1636`, `THR-611`, `THR-616`, `THR-670`, `THR-830` |
| `trait` (4) | `traitDefinitionSeeding.ts`, `traitRefIndex.ts`, `traitRefValidation.ts`, `traitShape.ts` | `THR-1394`, `THR-1395`, `THR-1503`, `THR-786`, `THR-809` |
| `traits` (1) | `traits.ts` | `THR-786` |
| `treasure` (1) | `treasureMapConsumption.ts` | — |
| `trust` (1) | `trustMechanics.ts` | — |
| `twilight` (1) | `twilight.ts` | `THR-1381` |
| `undertaking` (10) | `undertakingCapabilityGrowth.ts`, `undertakingCatalystAnchor.ts`, `undertakingCheckpoints.ts`, `undertakingDeed.ts`, `undertakingEconomy.ts`, `undertakingMoments.ts`, `undertakingMotive.ts`, `undertakingProse.ts`, `undertakingResolver.ts`, `undertakingReviewLevers.ts` | `THR-1281`, `THR-1292`, `THR-1297`, `THR-1299`, `THR-1300`, `THR-1392`, `THR-1397`, `THR-1434`, `THR-1440`, `THR-1511`, `THR-1937`, `THR-1967`, `THR-2279` |
| `unified` (4) | `unifiedActionLifecycle.ts`, `unifiedActionPhases.ts`, `unifiedActionResolution.ts`, `unifiedCandidates.ts` | `Phase 1`, `Phase 2`, `Phase 3`, `Phase 4`, `Phase 6`, `Phase 7` |
| `unrest` (1) | `unrestPressure.ts` | `THR-1934`, `THR-1957`, `THR-2040` |
| `unrestpressure` (8) | `unrestPressure/bands.ts`, `unrestPressure/defection.ts`, `unrestPressure/describe.ts`, `unrestPressure/hunger.ts`, `unrestPressure/inputs.ts`, `unrestPressure/leave.ts`, `unrestPressure/rising.ts`, `unrestPressure/turns.ts` | `THR-1934`, `THR-1957`, `THR-2033` |
| `view` (1) | `viewLevel.ts` | — |
| `views` (76) | `views/armedTargets.ts`, `views/ceremonyVisuals.ts`, `views/connections.ts`, `views/contentTagChips.ts`, `views/dialogDressing.ts`, `views/doomFeedings.ts`, `views/doomStayNotice.ts`, `views/entityVisualResolver.ts`, `views/essenceRefill.ts`, `views/find.ts`, `views/godRail.ts`, `views/hexContents.ts`, `views/interruptRegistry.ts`, `views/knowledge.ts`, `views/landIndex.ts`, `views/ledgerRail.ts`, `views/lenses/lensTypes.ts`, `views/lenses/lensView.ts`, `views/lenses/threadsLens.ts`, `views/lenses/tradeLens.ts`, `views/lenses/troubleLens.ts`, `views/map/activityIcons.ts`, `views/map/agentVisibility.ts`, `views/map/agents.ts`, `views/map/armiesAndBattles.ts`, `views/map/companies.ts`, `views/map/focusTargets.ts`, `views/map/mapPosition.ts`, `views/map/mapTypes.ts`, `views/map/minimap.ts`, `views/map/places.ts`, `views/map/realmInk.ts`, `views/map/threadLines.ts`, `views/needsYou.ts`, `views/reachGrowthMarks.ts`, `views/readView.ts`, `views/rivalEntry.ts`, `views/rowVisual.ts`, `views/selectors.ts`, `views/stage/baseStepForecast.ts`, `views/stage/buildAftermathConsequences.ts`, `views/stage/buildFightChanges.ts`, `views/stage/buildGateDutyEncounterStageModel.ts`, `views/stage/buildLairMonsterCardModel.ts`, `views/stage/buildNudgePhaseModel.ts`, `views/stage/buildNudgeWriteChanges.ts`, `views/stage/buildOpponentHeaderModel.ts`, `views/stage/buildSimpleEncounterStageModel.ts`, `views/stage/buildStepCastModel.ts`, `views/stage/buildUnifiedEncounterStageModel.ts`, `views/stage/chipCollaborators.ts`, `views/stage/encounterIllustration.ts`, `views/stage/encounterNotificationRuntime.ts`, `views/stage/momentCardModel.ts`, `views/stage/narrativeLinker.ts`, `views/stage/stageView.ts`, `views/stage/types.ts`, `views/subjects/actOn.ts`, `views/subjects/crossroadsRow.ts`, `views/subjects/factionRows.ts`, `views/subjects/godSheet.ts`, `views/subjects/itemRows.ts`, `views/subjects/landName.ts`, `views/subjects/landProse.ts`, `views/subjects/linkedProse.ts`, `views/subjects/pageResolvers.ts`, `views/subjects/personRows.ts`, `views/subjects/placeRows.ts`, `views/subjects/relicGallery.ts`, `views/subjects/sentenceRows.ts`, `views/subjects/subjectPage.ts`, `views/subjects/subjectTypes.ts`, `views/types.ts`, `views/viewConstants.ts`, `views/viewContext.ts`, `views/warmRecap.ts` | `THR-1004`, `THR-1164`, `THR-1173`, `THR-1282`, `THR-1298`, `THR-1299`, `THR-1433`, `THR-1486`, `THR-1498`, `THR-1521`, `THR-1550`, `THR-1551`, `THR-1552`, `THR-1553`, `THR-1557`, `THR-1561`, `THR-1608`, `THR-1670`, `THR-1733`, `THR-1750`, `THR-1792`, `THR-1800`, `THR-1820`, `THR-1822`, `THR-1827`, `THR-1829`, `THR-1831`, `THR-1832`, `THR-184`, `THR-1846`, `THR-1853`, `THR-1875`, `THR-1876`, `THR-1877`, `THR-1878`, `THR-1879`, `THR-1892`, `THR-1893`, `THR-1894`, `THR-1896`, `THR-1898`, `THR-1899`, `THR-1900`, `THR-1901`, `THR-1902`, `THR-1906`, `THR-1909`, `THR-1910`, `THR-1911`, `THR-1913`, `THR-1914`, `THR-1915`, `THR-1926`, `THR-1928`, `THR-1955`, `THR-1957`, `THR-1985`, `THR-2097`, `THR-2098`, `THR-2101`, `THR-2102`, `THR-2103`, `THR-2146`, `THR-2147`, `THR-2149`, `THR-2173`, `THR-2184`, `THR-2185`, `THR-2189`, `THR-2207`, `THR-2211`, `THR-2237`, `THR-2240`, `THR-2255`, `THR-2256`, `THR-502`, `THR-637`, `THR-638`, `THR-668`, `THR-670`, `THR-775`, `THR-880`, `THR-971`, `THR-978` |
| `vignette` (1) | `vignetteProse.ts` | — |
| `visibility` (1) | `visibility.ts` | — |
| `want` (2) | `wantAim.ts`, `wantEndings.ts` | `THR-2280`, `THR-2281`, `THR-2283`, `THR-2291` |
| `war` (1) | `warAims.ts` | `THR-1868`, `THR-1933` |
| `waraims` (6) | `warAims/context.ts`, `warAims/defence.ts`, `warAims/enemy.ts`, `warAims/score.ts`, `warAims/sheetView.ts`, `warAims/townValue.ts` | `THR-1922`, `THR-1933`, `THR-1974` |
| `wealth` (1) | `wealth.ts` | `THR-1931` |
| `wheel` (1) | `wheel.ts` | — |
| `work` (1) | `workProgress.ts` | `THR-1962` |
| `world` (8) | `worldGenData.ts`, `worldPast.ts`, `worldPastAmbitions.ts`, `worldPastWords.ts`, `worldRefResolver.ts`, `worldScenarioCensus.ts`, `worldSeed.ts`, `worldSoul.ts` | `THR-1160`, `THR-1164`, `THR-1165`, `THR-1212`, `THR-1631`, `THR-1632`, `THR-1656`, `THR-1657` |
| `worldgen` (15) | `worldgen/WorldGenPipeline.ts`, `worldgen/constants.ts`, `worldgen/passes/pass00-grid.ts`, `worldgen/passes/pass01-provinces.ts`, `worldgen/passes/pass02-elevation.ts`, `worldgen/passes/pass03-coastline.ts`, `worldgen/passes/pass04-climate.ts`, `worldgen/passes/pass05-hydrology.ts`, `worldgen/passes/pass06-tempReassess.ts`, `worldgen/passes/pass07-biome.ts`, `worldgen/passes/pass07b-cultureTerrainNudge.ts`, `worldgen/passes/pass08-smoothing.ts`, `worldgen/passes/pass09-validation.ts`, `worldgen/passes/pass10-fantasyOverlay.ts`, `worldgen/types.ts` | `Phase 3` |
| `yield` (1) | `yieldOps.ts` | `THR-1428`, `THR-1439` |

---

_Counts: 28 registered subsystems (2 dormant) · 115 tick phases · 244 engine domains · 826 modules._
