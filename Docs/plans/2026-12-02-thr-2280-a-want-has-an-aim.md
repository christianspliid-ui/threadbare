> **title:** A want has an aim — an event-born want names the person or place it is about, its holder leans toward scenes with them and sets out after them while the want is fresh (THR-2280)
> **linear_issue:** THR-2280
> **author:** Claude Code (design session)
> **created:** 2026-12-02
> **three_pillars:** Engine done (one reader, one pull, one journey) · Content done (aim table, lines, receipt clauses, a scene batch) · UI done (sheet line, receipt clause, set-out line, no new surface)

Plan-size-exempt: multi-slice programme doc. Five build tickets share one aim table, one constants table and one player-text table; splitting the doc would restate all three per slice.

# A want has an aim (THR-2280)

*A vow against the Captain should put its holder on the road to the Captain. A watch over Thornhaven should keep its holder in Thornhaven. Today a want born of an event names a person and a place in its data, and its holder lives exactly as before. This plan gives each of the nine event-born wants one aim, read from fields the want already carries, and three ways the aim reaches a choice: scenes with the person, scenes at the place, and setting out.*

## Why this is load-bearing

Christian approved "Wants with an aim and an end" on 2026-12-02 ("Yes, all of it in order"); this is piece 3. Its promise in the proposal: "The avenger keeps turning up where the culprit is. The one who swore to protect a town stays near it."

[THR-2279](https://linear.app/threadbare/issue/THR-2279) repaired the scoring, and works in a vendetta's name now land on the culprit (20 of 22, was 0 of 18). That is aim at a distance. Measured on main after that repair (medium map, 400 ticks, seeds 42, 99 and 123, deciding mortals only, 53 event-born wants):

| Reading | Measured |
|---|---|
| Wants naming a culprit: days the holder spent within five hexes of them | 102 of 1,102 (9%) |
| The same holders: mean distance to the culprit when the want began, and when it ended | 14.7 → 14.1, 7.3 → 6.8, 16.6 → 17.1 hexes (unchanged) |
| Their scenes played on the culprit's hex | 7 of 283 |
| Protect the Home (21 holders): scenes at the home | 430 of 1,005 (43%); all deciding mortals play 26% of scenes on their home hex |
| Protect the Home: holders who ended five or more hexes from the home they swore to guard | about 9 of 21 |
| Reclaim the Homeland (8 holders): scenes at the seized holding | 0 of 95; none came nearer than five hexes |
| Flee the Ravaged Land, Avenge the Wrong on deciding mortals | 0 holders in all three worlds |

An avenger strikes the culprit's holdings from across the map and never goes near them. Half of those who swore to guard a town wander off. Nobody who means to take a holding back walks toward it. A player reading the sheet reads a vow, then watches a life the vow does not touch. The sibling design ([a want has an end](2026-12-02-thr-2281-a-want-has-an-end.md)) closes these arcs; without an aim, most of them will close cold.

## Substrate inventory

Measured on main @ 77d7477. Inventory systems: **Ambitions & Undertakings** (🟢 ACTIVE), **Encounters & Dilemmas** (🟢 ACTIVE), **Movement & Colocation** (🟢 ACTIVE), and the `grievance`, `relocation` and `appointments` module groups. Nothing is green-field; every row extends.

| Existing substrate | Status | Finding | This plan |
|---|---|---|---|
| `pursues` edge: `culpritAgentId`, `mintedByEventId`, `heat`, `harmMagnitude`; the minting `event` node: `occurred_at`, `targetNodeId`, `culpritAgentId` | 🟢 | Person, site and holding are all already recorded. Nothing reads them to steer a scene or a step. | **reads**: the aim is derived from these, no new field for it |
| `scoreAndSelect` (`encounterScoring.ts`): `ambitionBoost` through `ambitionReachPull` | 🟢 | A want pulls scenes of its Reach wherever they are and whoever is in them. | **keeps**; the aim is a second, separate term |
| Named multipliers on the board (`decisionBoard.ts`): `whisperPull`, `firstPathPull`, stamped by a post-pass (`applyFirstPathPull` in `phaseAgentDecision.ts`), read as one factor of the encounter score | 🟢 | The pattern for "one named, traced term in the board's one currency". | **extends**: `aimPull` is a third multiplier of the same kind |
| Culprit-first on works (`GRIEVANCE_CULPRIT_AIM_WEIGHT`, `aimedAtCulprit`, `cappedBelowCulprit`) | 🟢 | Works only, grievances only; finds the culprit through `findGrievanceForAmbitionTemplate`. | **extends**: the lookup goes through the one aim reader, so a soft want that names a person gets the same rule |
| Social scenes (`socialEncounterGeneration.ts`): offered for agents within `VISIBLE_AGENT_MAX_HOPS` (2), each carrying `targetAgentId`; `bondBonus` with `RIVAL_BOND_BOOST` | 🟢 | A scene with the culprit is only ever on offer when the holder is within two hexes. Templates are chosen by place, not by what stands between the two. | **reads** `targetAgentId`; the gap in tone is ticket 4 |
| Appointments, departing regime: a journey that competes with the best remaining scene (`scoreMovementCandidate`, `queueAppointmentJourney`, `initMovementState`), and an `agent_movement` line | 🟢 | The one sanctioned way a mortal chooses to travel for a reason. Never forced. | **extends**: an aim journey competes the same way and is queued through the same movement state |
| `relocationIntent.ts`: additive lean `W/(1+dist)`, destination resolvers (`away`, `nearest_settlement`) | 🟢 | "A lean, not a path": too weak to carry anyone across the map, by its own note. | **reads** the two destination resolvers for Flee; the lean is untouched |
| `computeThreatModifier` (`movementCandidates.ts`): courage against a hex's threat | 🟢 | Already prices a dangerous destination by temperament. | **reads**: a prudent avenger does not walk into a stronghold |
| Motive receipt (`foreshadowing/motiveReceipt.ts`, fifteen contribution kinds; clauses in `foreshadowing-content.ts`) and `canReadIntention` (`intentionReading.ts`) | 🟢 | No kind says "because of who is here". | **extends**: one kind, `aim` |
| Ambitions cards (`personRows.ts`): "Born of …", "Against … — burning" | 🟢 | States the want. Never says what the holder is doing about it. | **extends**: one line under the existing ones |
| `scripts/coherence-census.ts`: aim reading counts works only | 🟢 | No reading for nearness or shared scenes. | **extends**: four readings |

## Decisions (made in this design session; veto in chat)

1. **An aim is read, not stored.** A want's aim is the person in `culpritAgentId` and a place found from `mintedByEventId`, chosen by a per-template row in one data table. One function, `readWantAim()`, is the only reader. Rejected: a new edge from the want to its aim (a second record of what the edge and its event already say, and the sibling's endings bind through those same two fields).
2. **One aim at a time.** A mortal holding several aimed wants is steered by the hottest. Ties go to the want's priority, then the edge id. The others wait. Rejected: summing pulls (a mortal dragged three ways reads as noise, and the receipt could not say why in one clause).
3. **The grip is the heat.** How hard an aim pulls is the want's `heat` on the same edge the sibling cools. Burning and hot grip; cooling only leans. There is no second number and no second word (Law 43). Christian's default from the proposal stands (approved within "Yes, all of it in order", 2026-12-02; no veto recorded on the ticket or in chat since): harm-born wants grip hard while fresh and loosen as they cool; everyday wants, when piece 5 gives them an aim, only lean.
4. **Three ways in, all on the board's one currency.** A scene with the aimed person is pulled. A scene at the aimed place is pulled (or, for Flee, pushed). When the aim is out of reach, setting out for it competes with the best scene on offer. None of the three bypasses a gate: eligibility, cooldowns, the forecast window and the motive gate all run as they do today.
5. **The avenger travels.** This is how the proposal's promise is kept, since a scene with the culprit is only on offer within two hexes and avengers start seven to seventeen away. The journey is chosen, never forced: it loses to a good enough scene at hand, it loses to a promise already made (an appointment outranks it), and a prudent mortal will not walk into a dangerous hex. Rejected: a stronger version of the existing lean (measured too weak by its own design), and moving the mortal by fiat (Law 9 applies to the world's hand as much as the player's).
6. **A scene with the culprit should suit the vow.** The pull on a scene with the aimed person is scaled by how well the scene's Reach fits the want (`reachAffinity`, which every template already carries). An avenger is pulled hard toward a confrontation and barely toward sharing a tale.
7. **Avenge the Wrong names the one who did it.** It is born of a scene, so the other party of that scene is its culprit. The mint lane writes `culpritAgentId` and `harmMagnitude` on the edge, as the sibling design asked, and the template gains Seek Revenge's strategic profile. The sibling's vengeance endings then apply with no change there.
8. **Flee is a journey away.** The holder sets out for the nearest settlement far enough from the site, and is pushed off scenes near it. Arrival and dwell are what the sibling's **gone** ending already reads.
9. **A mood has no aim.** A background mortal's mood (sibling decision 6) steers nothing and its card shows no aim line. Found Something New has no aim either: it is about no person and no existing place.
10. **A vow can go cold on the road.** Travel does not pause cooling. A chase that outlasts the anger ends by the sibling's **went_cold**, which is a true ending.

## Engine pillar

### The aim table

`WANT_AIMS` (new, `src/data/want-aims.ts`): template id → who, where, and which way.

| Template | Person | Place | Sense | Journey goes to |
|---|---|---|---|---|
| `ambition_seek_revenge`, `ambition_avenge_fallen` | culprit | — | toward | where the culprit is |
| `ambition_avenge_the_wrong` | culprit (written at mint, slice 2) | — | toward | where the culprit is |
| `ambition_reclaim_homeland` | culprit | the seized holding (the event's `targetNodeId`) | toward | the holding |
| `ambition_protect_the_home` | — | the home the sibling's `agent_home_struck` (new), from the sibling's slice 2, reads | stay | home, when away |
| `ambition_flee_the_ravaged_land` | — | the minting site (`occurred_at`) | away | nearest settlement beyond `WANT_AIM_FLEE_MIN_HEXES` |
| `ambition_rebuild_from_ashes` | — | the minting site | toward | the site |
| `ambition_chase_the_wonder` | — | the minting site | toward | the site |
| `ambition_found_anew` | — | — | — | no aim |

### Systems design

One new engine file, `src/engine/wantAim.ts`, with three pure functions.

- **`readWantAim(graph, holderId)`** returns the holder's one live aim or `null`: the edge, the person (id and hex) if any, the place (id and hex) if any, the sense, and the grip. It walks the holder's `pursues` edges, keeps those that are `active`, event-born, not a mood, and have a row in `WANT_AIMS`, resolves each, and returns the hottest. A person who is dead or gone resolves to no person; an aim left with neither person nor place is no aim. Grip is `heat` clamped to 0..1; an event-born edge with no heat yet (a soft want before the sibling's slice 2) reads `WANT_AIM_LEAN_GRIP`.
- **`applyWantAimPull(decision, aim, threshold)`** is the post-pass, modelled line for line on `applyFirstPathPull`: it stamps `aimPull` on each scored candidate the aim touches, rescales `finalScore` by the same factor so the candidate can enter the short list, and re-sorts. The board multiplies the encounter score by `aimPull` beside `whisperPull` and `firstPathPull`.
- **`scoreAimJourney(aim, travelTicks, threatModifier)`** prices setting out.

### Resolution logic

**Scene with the person.** For a candidate whose `targetAgentId` is the aimed person:

`aimPull = 1 + WANT_AIM_PERSON_PULL × grip × fit`, where `fit = max(WANT_AIM_OFF_REACH_FIT, affinity of the want for the scene's Reach ÷ the want's highest affinity)`.

At full heat a confrontation with the culprit scores three times its ordinary value; a tale shared with them, one and a half times. As the vow cools the factor falls toward one.

**Scene at the place.** For a candidate whose hex is within `WANT_AIM_NEAR_HEXES` of the aimed place, with `nearness` falling linearly from 1 on the hex to 0 at the edge:

- sense `toward` or `stay`: `aimPull = 1 + WANT_AIM_PLACE_PULL × grip × nearness`
- sense `away`: `aimPull = 1 − WANT_AIM_AWAY_PUSH × grip × nearness`

A candidate touched by both the person and the place takes the larger factor, not the product. Every factor is clamped to `WANT_AIM_PULL_MIN`..`WANT_AIM_PULL_MAX`.

**Setting out.** On a decision where the holder is not already travelling, the board has not just chosen a work in the want's name, holds no appointment in its departing or waiting regime, has no work in progress in the want's name, and is not inside `WANT_AIM_SET_OUT_COOLDOWN_TICKS` of the last arrival: if grip is at least `WANT_AIM_SET_OUT_MIN_GRIP` and the journey's goal is farther than `WANT_AIM_NEAR_HEXES`,

`journeyScore = WANT_AIM_JOURNEY_PULL × grip × threatModifier ÷ (1 + WANT_AIM_JOURNEY_DECAY × travelTicks)`

and the holder sets out when that beats the best remaining candidate's `finalScore`, exactly as the departing regime compares a promise's journey today. The journey is queued through `initMovementState` on the road-aware path, hex path as fallback; no second movement path exists.

**Pursuit.** A culprit moves. The memo of the journey (which edge, which destination, when) sits on the holder as a trace memo, like the appointment regime memo. On each ambition pass (every 15 ticks) a travelling holder whose person has moved more than `WANT_AIM_NEAR_HEXES` from the destination is re-routed to where they are now. On arrival the cooldown starts; it is waived if the person has since left. A holder whose want has ended finishes the walk and is steered no further.

**How the three existing forces interact.**

| Force | Interaction |
|---|---|
| Travel cost (`TRAVEL_COST_WEIGHT` on a scene's distance) | Unchanged and applied first. `aimPull` multiplies what is left, so a far aimed scene is still dearer than a near one. Distance to the aim itself is paid in the journey's own decay. |
| Novelty and cooldowns | Unchanged. A scene on cooldown is not a candidate, and novelty still thins a repeated template on the short list. The avenger keeps turning up; the same scene does not loop (Law 24). |
| Forecast window (engagement fit) | Unchanged. A mortal is not pulled into a scene far outside what they can do (Law 20). |
| Reach pull of the same want (`ambitionBoost`) | Unchanged and separate: Reach says what kind of thing, aim says with whom and where. A confrontation with the culprit earns both, which is the intent. |
| Bond (`RIVAL_BOND_BOOST`) | Unchanged. It is about trust between two mortals, not about a want. |
| Culprit-first on works | Same rule, now found through `readWantAim()`, so it and the scene pull can never name different people. |
| Grievance urgency (`GRIEVANCE_URGENCY_WEIGHT` × heat on a work in the vendetta's name) | Unchanged, and it wins. The set-out check runs after the board has chosen: if the board's choice this decision is a work in the want's name, the holder does that work and does not set out. Striking from afar is a true way to pursue a vow; the journey fills the days between works. The same heat therefore never bids against itself. The first nearness reading in § Census targets is the watch on this: if avengers only ever work from afar it fails, and the first response is to defer only to a work already in progress. |

### Graph nodes / edges

No new node or edge type. `culpritAgentId` and `harmMagnitude`, both existing `pursues` properties, are newly written on Avenge the Wrong edges at mint (slice 2), with `harmMagnitude` from `WANT_SCENE_WRONG_MAGNITUDE`. The journey memo `aimJourney` on the agent node is transient travel state beside `movementState`, not a relationship: the relationship is the `pursues` edge it names. `ScoredCandidate` and the board entry each gain an optional `aimPull`.

### Tick phases · PRNG

Agent decision phase only: the reader and the pull run where `applyFirstPathPull` runs; the set-out comparison runs where the departing regime's does; re-routing rides the existing 15-tick ambition pass. No random draw anywhere. Ties resolve by heat, then priority, then edge id.

## Content pillar

### Data tables

`WANT_AIMS` holds, per template: the aim row above, the sheet lines by posture, the set-out line, and the receipt clause. One table, so the sheet, the chronicle and the receipt cannot name different aims (PC-6). It sits outside `ambition-templates.ts` for the reason the sibling's ending table does.

Slice 2 adds a `strategicProfile` to `ambition_avenge_the_wrong`, carried over verbatim from `ambition_seek_revenge`, the way the three grievance templates already share theirs.

### Prose tables

Sample lines are in § Player-facing text. Ticket 3 writes variants through the prose pipeline: set-out lines and receipt clauses, in the plain register the ending lines use. Receipt clauses use the existing typed slots (`{Subject}`, `{v:verb}`) plus `{person}` and `{place}`, each with a worded fallback.

### Encounter templates

No scene today is written as a meeting between a wronged mortal and the one who wronged them. Decision 6 re-weights the scenes that exist. Ticket 4 is one batch of six through the encounter factory, each eligible only when the drawer's aimed person is the scene's other party: three for a vow (a confrontation, a watch kept from across a room, a challenge refused), one for a holding (standing at the gate of what was taken), two for a watch (walking the walls; a stranger asked their business). The gate is a template flag in the manner of `requiresOpposingBand`, so it can only hide content.

### Attachment content

N/A, none.

## UI pillar

*Screenshot tool: Playwright (DOM). Nothing here is WebGL.*

### Player-facing display

No new surface. Three existing ones say more:

- **Sheet → Ambitions cards** (`personRows.ts`): one aim line under the existing lines of an event-born want. It says what the holder is doing about the want now. Names are links. No aim line on a mood, on Found Something New, or on a want that is not the holder's one live aim.
- **"Why they chose this"** (motive receipt): one clause when `aimPull` was among the reasons a scene won, shown only where `canReadIntention` already lets the player read this mortal's intentions.
- **News and Chronicle**: one line when a deciding mortal sets out for an aim.

### Player-facing text

Rendered samples, with Lirik and the Captain of The Shattered Sanctum from the proposal.

| Surface | Exact text the player reads | Complaint class | How the player understands it |
|---|---|---|---|
| Card, vow, far | "Against the Captain of The Shattered Sanctum — burning" (today's line), then "Far from them, for now." | PC-1 | The second line answers "so what are they doing about it" |
| Card, vow, travelling | "On the road after them." | PC-4 | The sheet says a journey is under way and why, before the player wonders where Lirik went |
| Card, vow, near | "Keeping close to them." | none | |
| Card, Avenge the Wrong | "Born of the bloodshed at Thornhaven — hot" (the sibling's line), then "Means to answer Orsk the Flayer for it." | PC-6 | The heat word stays on the line the sibling put it on; this line only adds the name |
| Card, Reclaim | "Means to take Grey Cathedral back." · travelling: "On the road to Grey Cathedral." · there: "At the gates of Grey Cathedral." | none | |
| Card, Protect | "Keeps watch over Thornhaven." · away: "Away from Thornhaven, and meaning to return." · travelling: "On the road home to Thornhaven." | none | |
| Card, Flee | "Means to put Dunmar behind them." · travelling: "On the road away from Dunmar." · arrived: "Has put Dunmar behind them." | none | |
| Card, Rebuild | "Means to raise something where Dunmar burned." · travelling: "On the road back to Dunmar." | none | |
| Card, Chase the Wonder | "Following the wonder seen at the Glass Tor." | none | |
| Heat word tooltip (adds one sentence to the sibling's) | "How fresh this is. Burning, then hot, then cooling; when it cools with nothing done, it ends. While it burns or runs hot, it decides where they go." | PC-1 | The one place the grip is explained, in the heat's own words |
| News and Chronicle, set out after a person | "Lirik sets out after the Captain of The Shattered Sanctum." | PC-4 | The mortal's own move, told when it happens |
| Set out for a holding | "Lirik sets out for Grey Cathedral, meaning to take it back." | PC-4 | |
| Set out for home | "Mara turns back for Thornhaven." | PC-4 | |
| Set out away | "Hesk leaves Dunmar behind and makes for Saltway." | PC-4 | |
| Set out for a site | "Hesk goes back to what is left of Dunmar." · "Sella sets out for the Glass Tor, after the wonder." | PC-4 | |
| Receipt clause, person | "Lirik sought this out: the Captain of The Shattered Sanctum is here." | PC-2 | Says in a sentence that the vow, not chance, put them in this scene |
| Receipt clause, place | "Mara stays close to Thornhaven since the bloodshed there." | PC-2 | |
| Receipt clause, away | "Hesk wants no part of anything near Dunmar." (on the scene chosen instead) | PC-2 | |
| Fallbacks | a missing person reads "the one who wronged them"; a missing place reads "that place" | PC-3 | Words, never an id or a blank |

### How often a set-out line fires (PC-5)

Only a deciding mortal with a burning or hot aimed want can set out, and not again within `WANT_AIM_SET_OUT_COOLDOWN_TICKS` of arriving. The three measured worlds held 53 such wants across 1,200 ticks, and a want can set out once per journey-plus-cooldown window (one to three times over a typical life; Protect the Home only when its holder is away). That is an estimate of one set-out line every ten to twenty ticks across a world, before the existing threading gate and fog filter drop the ones for mortals the player neither follows nor can see; slice 1's census records the measured rate. A re-route in pursuit raises no line. The set-out line replaces the ordinary `agent_movement` travel line for that departure, so one journey is one row, never two. When several mortals set out on the same tick (a battle can mint many vendettas at once, and their holders reach the same decision together), each row stands alone when there are one or two; three or more who set out after the same person or for the same place on one tick share one row: "Lirik, Mara and two others set out after the Captain of The Shattered Sanctum." Grouping runs after the fog filter, so the row never names or counts a mortal the player cannot see. Each holder's card still shows their own line. The line is a News row, then the Chronicle; never a popup, never a halt (Law 15).

### UI Laws engaged

Law 13/14 (nearness is three phrases, never a count of hexes), Law 21 (person and place are links), Law 1 and 37 as on the existing card, Law 56 (the travelling line is shown only while the journey memo exists; the receipt clause only when `aimPull` was a recorded term). No new layout, so Law 33 is not newly engaged.

### Playtest signal

A tester who follows a mortal with a vow can say, from the sheet and the News alone, where that mortal went and why; and can name at least one scene the mortal shared with the person they swore against. No tester reports a mortal who swore to guard a town and was last seen a week's ride from it with no line saying why.

### Event notifications · Debug · Map

Events: `agent_movement` with significance `WANT_AIM_SET_OUT_SIGNIFICANCE`, the appointment journey's channel. Debug: the debug bridge's grievance reader gains `aim` (person, place, sense, grip, journey memo); the trace viewer shows `want_aim_set_out`; the board entry shows `aimPull` beside the other named multipliers. HexMapV2: N/A, the mortal's ordinary travel trail is the signifier.

## Where this agrees with the ending design

1. **The subject of a want.** No aim field is stamped; `culpritAgentId` and `mintedByEventId` stay the only record, and the sibling's four conditions are untouched.
2. **Avenge the Wrong.** Decision 7 writes exactly the two fields the sibling named.
3. **Flee.** Decision 8 supplies the movement **gone** needs. The executor confirms that arriving by an aim journey starts the residence clock `agent_left_minting_site` (new), from the sibling's slice 2, reads, and `WANT_AIM_FLEE_MIN_HEXES` is checked against that condition's notion of "not the site or inside it" so that arriving always satisfies it.
4. **One heat.** Grip is `heat`, read from the same edge. This plan writes no heat and changes no decay.
5. **Build order.** Slice 1 here does not edit `ambitionTick.ts`. Slice 2 does (the mint lane), so it runs after the sibling's slices 1 to 3 as a block.
6. **The three standing calls.** A vow is still kept only by an answer that weighs as much as the wrong; the aim only brings the avenger within reach. A culprit killed by another leaves no person, so the aim falls away on the same pass that **outlived** closes the vow. A mood has no aim.

## Census targets

Read with `npm run census:coherence`, seeds 42, 99 and 123, 400 ticks. Slice 1 adds the four nearness readings to the script and records the baseline on the commit before its change (after [THR-2283](https://linear.app/threadbare/issue/THR-2283), which keeps vendettas alive long enough to measure).

| Reading | Baseline | Target | After |
|---|---|---|---|
| Wants naming a living person, burning or hot: holder-days within five hexes of them | 9% (all heats) | at least 40% in each world | slice 1 |
| The same wants, lived 30 ticks or more: distance to the person at the end against the start | unchanged | half or less, as a median, in each world | slice 1 |
| Their holders' scenes with the aimed person as the other party | 7 of 283 on the person's hex | at least 1 in 5 while burning or hot | slice 1 |
| Works in a vendetta's name that land on the culprit (existing reading) | 20 of 22 | still at least 4 in 5 | slice 1 |
| Protect the Home: holders more than `WANT_AIM_NEAR_HEXES` from home when the want ends | about 9 of 21 | at most 1 in 5 | slice 2 |
| Reclaim the Homeland: holders who came within `WANT_AIM_NEAR_HEXES` of the holding | 0 of 8 | at least half | slice 2 |
| Flee: holders with a burning or hot want who reached a settlement beyond the flee distance | none held it | reported, not targeted, until a world produces three holders | slice 2 |
| Alignment against chance (existing reading) | +2.8, +4.8, +6.4 points | not lower than baseline less 2 points in any world | slices 1, 2 |

**The variety it is willing to trade.** The aim is meant to narrow a gripped mortal's life; that is the point. It is not meant to flatten the world.

| Reading | Limit |
|---|---|
| A holder with a burning or hot aim: share of their scenes that carried `aimPull` above one | at most half. Above that the vow has eaten the mortal |
| The same holders: distinct scene templates played over the want's life | at least two thirds of what holders of the same wants played at baseline |
| A holder: share of days spent travelling for the aim | at most a third |
| The whole world: distinct scene templates played, and idle rate of deciding mortals | within 5% and within one point of baseline |
| One culprit: scenes in any 30 ticks in which an avenger sought them out | at most four. Above that a culprit is being hounded, not hunted |

## Interface impact

New contracts in `scripts/interface-contracts.ts` and `Docs/canon/interface-map.md`: `want-aim-steers-scene-choice` (ambitions → encounter scoring and the board), `want-aim-sets-holder-moving` (ambitions → movement), `want-aim-reaches-sheet-and-receipt` (ambitions → sheet, receipt, chronicle). Amended: `ambition-biases-encounter-choice` (a second term beside Reach), `ambition-motive-receipts` (kind `aim`), `ambition-player-visibility` (the aim line), `world-events-mint-ambitions` (slice 2: culprit on Avenge the Wrong). Read without change: `appointment-pulls-agent-movement`, `relocation-intent-steers-agent-movement`, `harm-on-culprit-answers-grievance`.

## Wiring

> See checklist: Docs/plans/wiring-checklist.md

| Module | Orchestrator phase | UI component | GameState field | Trace emitted | Debug visibility |
|---|---|---|---|---|---|
| `wantAim.ts` reader and pull | agent decision | receipt clause; Ambitions card line | graph (`pursues` edge, event node) | `aimPull` on the board entry | board entry in the decision trace; bridge `aim` |
| `wantAim.ts` journey | agent decision; re-route on the ambition pass | set-out line; card "On the road" line | agent `movementState`, `aimJourney` memo | `want_aim_set_out` | trace viewer |
| `want-aims.ts` | data | all three surfaces | — | — | CMS tunables list |
| Mint lane (slice 2) | ambition pass | card line names the culprit | `pursues` edge | existing mint trace gains the culprit | existing |
| Census | script | — | — | — | `npm run census:coherence` |

Prose pipeline: set-out lines and receipt clauses go through `enrichProse()` as the appointment line and existing clauses do. Player controls: none (Law 9).

## Constants table

All new, in `src/data/want-aims.ts`. Starting values; slice 1 and slice 2 tune them against § Census targets and say what they changed.

| Constant | Default | Purpose |
|---|---|---|
| `WANT_AIM_PERSON_PULL` | 2.0 | Pull on a scene with the aimed person, at full grip and full fit |
| `WANT_AIM_OFF_REACH_FIT` | 0.25 | Least fit: how much of the pull a scene of the wrong kind still earns |
| `WANT_AIM_PLACE_PULL` | 1.0 | Pull on a scene on the aimed place's hex, at full grip |
| `WANT_AIM_AWAY_PUSH` | 0.5 | Push off a scene on the site's hex, for Flee |
| `WANT_AIM_NEAR_HEXES` | 2 | "Near": matches the range at which a scene with someone can be offered |
| `WANT_AIM_PULL_MIN` · `WANT_AIM_PULL_MAX` | 0.5 · 3.0 | Clamp on the factor |
| `WANT_AIM_LEAN_GRIP` | 0.25 | Grip of an event-born want with no heat; the level piece 5's everyday wants will use |
| `WANT_AIM_SET_OUT_MIN_GRIP` | 0.4 | Least grip to set out: the floor of "hot" |
| `WANT_AIM_JOURNEY_PULL` | 4.0 | Worth of setting out, at full grip, before distance and threat |
| `WANT_AIM_JOURNEY_DECAY` | 0.03 | Loss per tick of travel; gentler than a promise's, since a culprit is usually far |
| `WANT_AIM_SET_OUT_COOLDOWN_TICKS` | 30 | Rest after arriving before setting out again |
| `WANT_AIM_FLEE_MIN_HEXES` | 8 | How far from the site counts as away |
| `WANT_AIM_SET_OUT_SIGNIFICANCE` | 0.35 | Chronicle weight of the set-out line; the appointment journey's |
| `WANT_SCENE_WRONG_MAGNITUDE` | 0.4 | Harm an Avenge the Wrong edge records; below a severed tie, so one real answer keeps it |

## Tracing

```ts
// On the board entry and the scored candidate, beside whisperPull and firstPathPull
aimPull?: number;

// Emitted when a holder sets out for an aim, and again on a re-route (rerouted: true)
interface WantAimSetOutTrace {
  type: 'want_aim_set_out';
  agentId: string;
  edgeId: string;            // the pursues edge
  templateId: string;
  sense: 'toward' | 'away' | 'stay';
  personId?: string;
  destinationId: string;
  grip: number;
  travelTicks: number;
  threatModifier: number;
  journeyScore: number;
  beatScore: number;         // the best remaining candidate it beat
  rerouted?: true;
}
```

The receipt contribution of kind `aim` carries the minting event as its provenance node, so "why this scene" traces to the wrong itself.

## Fail-soft table

| Failure case | Fallback |
|---|---|
| A template has no row in `WANT_AIMS` | No aim; today's behaviour |
| `culpritAgentId` names a node that is gone or dead | No person. A place, if the row has one, still holds; otherwise no aim |
| `mintedByEventId` names a node that is gone, or the event has no site or target | No place; a person, if any, still holds |
| The holder or the person has no resolvable hex | That part of the aim is skipped for this decision |
| `heat` missing or not finite | `WANT_AIM_LEAN_GRIP`: the want leans and cannot set out |
| The want has no `reachAffinity` | Fit reads 1 |
| No path to the destination, or no settlement far enough for Flee | No journey; scene pull and push still apply |
| The journey memo names an edge that is no longer active | Memo cleared; the walk in progress finishes as ordinary travel |
| The grouped set-out row has no words for a template | Each holder's own row is posted |
| A line or clause is missing for a template | The card shows no aim line; the set-out uses the ordinary movement line; the receipt omits the clause |

## New names

- `readWantAim()`, `applyWantAimPull()`, `scoreAimJourney()` — the reader, the post-pass and the journey price, in `src/engine/wantAim.ts`
- `src/engine/wantAim.ts` and `src/data/want-aims.ts` — the two new files
- `WantAim` and `WANT_AIMS` — the aim type and table
- `aimPull` — the named multiplier on the candidate and the board entry
- `aimJourney` — the journey memo on the agent node
- `want_aim_set_out` and `WantAimSetOutTrace` — the trace
- `aim` — the new motive-receipt contribution kind
- `requiresAimedPerson` — the scene template flag ticket 4 adds
- `want-aim-steers-scene-choice`, `want-aim-sets-holder-moving`, `want-aim-reaches-sheet-and-receipt` — the interface contracts
- `WANT_AIM_PERSON_PULL`, `WANT_AIM_OFF_REACH_FIT`, `WANT_AIM_PLACE_PULL`, `WANT_AIM_AWAY_PUSH`, `WANT_AIM_NEAR_HEXES`, `WANT_AIM_PULL_MIN`, `WANT_AIM_PULL_MAX`, `WANT_AIM_LEAN_GRIP`, `WANT_AIM_SET_OUT_MIN_GRIP`, `WANT_AIM_JOURNEY_PULL`, `WANT_AIM_JOURNEY_DECAY`, `WANT_AIM_SET_OUT_COOLDOWN_TICKS`, `WANT_AIM_FLEE_MIN_HEXES`, `WANT_AIM_SET_OUT_SIGNIFICANCE`, `WANT_SCENE_WRONG_MAGNITUDE` — the constants

## Blast Radius

| File | Importer count | Cascade-risk note |
|---|---|---|
| `src/types/trace.ts` | 148 | One member added to the trace union. Additive; build the payload as a typed const |
| `src/engine/encounterScoring.ts` | 37 | One optional field on `ScoredCandidate`. No scoring line inside `scoreAndSelect` changes |
| `src/engine/decisionBoard.ts` | 19 | One optional field on the entry, one factor in the encounter product, and the culprit lookup routed through the reader. Fixed-seed boards change wherever an aim is live |

## Build tickets

| # | Ticket | Pillars | Blocked by |
|---|---|---|---|
| 1 | An avenger goes after the one they swore against: the reader and table (person rows), the scene pull with fit, setting out and pursuit, culprit-first through the reader, the card line, the receipt clause, the set-out line, the trace, the four census readings | Engine · Content · UI | THR-2283 |
| 2 | A want keeps its holder near a place, or sends them from it: place rows and the three senses, the return home, Flee's journey, the culprit and profile for Avenge the Wrong, their lines | Engine · Content · UI | 1, THR-2284, THR-2285 |
| 3 | Aim lines, written: variants for set-out lines, card lines and receipt clauses through the prose pipeline | Content · Engine N/A (data only) · UI N/A (the surfaces ship in 1 and 2) | 2 |
| 4 | Scenes for facing the one who wronged you: one batch of six through the encounter factory, behind `requiresAimedPerson` | Content · Engine (one filter flag) · UI N/A (scenes use the existing scene surface) | 1 |
| 5 | UL proposal: the term **Aim**; **Heat** gains "and decides how hard the aim grips" | Docs | — |

## Done when

- [x] Plan doc and brainstorm companion written; intent-judge verdict and forked audits recorded below.
- [x] Census targets stated with the variety limits (§ Census targets).
- [x] Build tickets 1 to 5 filed with coordination blocks (THR-2291, THR-2292, THR-2295, THR-2293) and the UL-proposal issue (THR-2294).

Each build ticket's Done-when adds: its census rows, pasted for all three seeds, with the variety limits beside them; the distribution of `beatScore` against `journeyScore` from the trace, as the evidence for the journey constants it shipped; tick time before and after on a 400-tick run; the rulebook lines in § Rulebook impact; `interface-map` rows; the UL edits once the proposal is accepted; and the UI evidence its size owes.

## Kill criteria

- Nearness stays under 20% of holder-days after `WANT_AIM_JOURNEY_PULL` has been doubled: the fault is the cost of travel, not the aim. Stop and file it against movement.
- Any variety limit is passed in two of three worlds: lower `WANT_AIM_PERSON_PULL` first, then raise the cooldown. If the limits and the nearness target cannot both be met, bring the trade to Christian in game terms.
- A culprit is hounded (the last variety row): add a per-culprit rest before lowering anyone's pull.
- A cold playtest reports set-out lines as noise: lower `WANT_AIM_SET_OUT_SIGNIFICANCE` so fewer set-outs reach the Chronicle, before touching the journey.
- Scenes with the culprit read as off-tone in slice 1's evidence (a vow-holder dining with their enemy): remove the off-Reach pull by setting `WANT_AIM_OFF_REACH_FIT` to zero, and move ticket 4 ahead of ticket 2.

## Coordination block

**Suggested model:** Fable or Opus for tickets 1 and 2 (the decision phase and the board decide what every deciding mortal does next); the prose pipeline for 3; the encounter factory for 4.
**Parallel-safe with:** the sibling's ticket 4 (profiles for Rebuild and Found) and ticket 5 (ending lines). Tickets 3 and 4 here with each other.
**Mutex with:** THR-2283 and THR-2284 on `personRows.ts` and `person-sheet-words.ts` (all three edit the Ambitions cards); the sibling's slices 1 to 3 on `ambitionTick.ts` (ticket 2 only: the mint lane); the sibling's ticket 4 on `ambition-templates.ts` (ticket 2 only: one profile).

**Files to touch:** create `src/engine/wantAim.ts`, `src/data/want-aims.ts`. Edit `src/engine/encounterScoring.ts` (one field), `src/engine/decisionBoard.ts`, `src/engine/phaseAgentDecision.ts`, `src/engine/movementCandidates.ts` (an optional decay argument that defaults to today's value, so every existing caller prices travel as before), `src/engine/foreshadowing/motiveReceipt.ts`, `src/data/foreshadowing-content.ts`, `src/engine/views/subjects/personRows.ts`, `src/data/person-sheet-words.ts`, `src/types/trace.ts`, `scripts/coherence-census.ts`, the debug bridge. Ticket 2 adds `src/engine/ambitionTick.ts`, `src/data/ambition-templates.ts`. Ticket 4 adds the encounter filter pipeline and six scene files.

## Notes for the executor

- The pull is a post-pass. Do not add a term inside `scoreAndSelect`; `applyFirstPathPull` is the model, including its handling of the idle threshold.
- The board never reads `finalScore`. The multiplier must be read by the board from the candidate, as `firstPathPull` is.
- Resolve "home" for Protect the Home with the same function the sibling's `agent_home_struck` uses. Two notions of home would let a mortal guard one town while the ending watches another.
- A person's hex comes from `resolveAgentHex`; a place's from `resolveLocationToHex`. The journey goes to the place tier (`resolveToParentLocation`), never to a sublocation.
- The measurement in § Why counted days within five hexes (the awareness range). The targets keep that range for the first reading so before and after compare; "near" for the pull and the lines is `WANT_AIM_NEAR_HEXES`.
- Cache the reader per holder per tick, on the session's `SimulationRuntime` and never at module scope (engine caches are owned per session). The pull, the journey and the board read through that cache inside the tick. The sheet runs outside the tick and calls the reader uncached; it is one mortal at a time.
- Before building slice 1, confirm on the ticket that Christian has not vetoed the grip default.
- Fixed-seed behaviour changes are expected in slices 1 and 2. Say so in the PR.
- Everyday wants are piece 5. Do not add rows for them, and do not let a want without `mintedByEventId` reach the reader.

## Three-pillar check

- [x] Engine pillar present: one reader, one named multiplier, one journey, no new node or edge
- [x] Content pillar present: the aim table as data, lines and clauses, a scene batch, one strategic profile
- [x] UI pillar present: the card line, the receipt clause, the set-out line, with exact text
- [x] Wiring section connects them

## Vision audit

- [x] No Vision premise is contradicted. Checked against the Laws that cite Vision: the mortal chooses the journey and the scene, the aim only weights them, and the player is given no new control (Laws 9, 10); the world pursues its own vendettas whether or not the god looks (Law 13); set-out is a line, never an interrupt (Law 15); the forecast window still filters what a mortal attempts (Law 20); a journey always ends in a line or a scene, and a vow that cools on the road ends by name (Laws 22, 24); one grip, which is the heat (Laws 42, 43); the receipt clause appears only for a mortal the player can read (Law 44); a mood shows no aim (Law 45).
- [x] Checked against the Vision notebook in the repo (`TheFantasyWorldSimulator/Vision/`). North star: "a grudge carried" is interior life the player must witness, and "the pleasure is witnessing, not steering"; an avenger who crosses the map for a reason the sheet states is that grudge made visible. Core loop: the scan "leaves most mortals alone", and set-out lines arrive as News without pulling the camera. Non-negotiables 1 (influence, not command), 3 (prose, never numbers: nearness is three phrases) and 4 (edges before id fields: no aim field is added; see § Graph nodes / edges) hold. Tension 4 (legibility against mystery): the card says what the mortal is doing, not what will happen when they arrive. Tension 5 (one story against breadth): only deciding mortals travel for an aim.
- [x] No Vision edit is needed.

## Rulebook impact

- [ ] This plan does not change a rule of play (not ticked: it changes two)
- [x] It does, and `Docs/canon/rulebook.md` is updated in the PR of the slice that ships each rule: "a mortal with a fresh want born of an event is drawn to scenes with the person it names, and will set out after them unless something nearer matters more; the draw fades as the want cools" (slice 1); "a want about a place keeps its holder near it, or, for one who means to flee, sends them from it" (slice 2). The quick reference mirrors the first.

> Brainstorm companion: `Docs/plans/2026-12-02-thr-2280-a-want-has-an-aim-brainstorm.md`.

## NFP-compliance table

| NFP | Verdict | Note |
|-----|---------|------|
| 1. Tunability | PASS | Fifteen named constants; the aim rows and every line are data |
| 2. Inspectability | PASS | `aimPull` is a named term on the board entry; the set-out trace carries both scores; the receipt traces to the minting event |
| 3. Determinism | PASS | No random draw; ties by heat, priority, edge id |
| 4. Fail-soft | PASS | Every absence reads as "no aim" or "no journey" (table above) |
| 5. Narrative over mechanical perfection | PASS | Fit favours a confrontation over a pleasantry; a prudent mortal stays away from a stronghold; a chase can go cold |
| 6. Additive over destructive | PASS | New files, optional fields, one new factor. Nothing is removed |
| 7. Performance budget | PASS with note | The reader runs for deciding mortals holding an event-born want (53 across three worlds), cached per tick. Not yet measured; each slice measures tick time |

## Intent-judge verdict

**Allow** (2026-12-02, second run, cold context, Reversible confirmed, 0 gaps, 0 violations). The first run returned Revise with three gaps, fixed inline: what the player reads when a set-out lands beside the ordinary travel line or beside many others (PC-5); how a heat-urgent work in the want's name relates to the same want's journey; and where the reader's cache lives. Four advisory notes from the second run were also applied: the set-out rate restated as an estimate, grouping placed after the fog filter, one kill criterion reworded, and the decay argument stated as optional.

## Forked-audit verdicts

*Generated by design-audit-pipeline — 2026-12-02. The three audits ran beside the second judge run; the only later edits were the four advisory notes above.*

### NFP audit

| NFP | Verdict | Evidence |
|-----|---------|----------|
| 1. Tunability | PASS | 15 named constants in `src/data/want-aims.ts`; aim rows, lines and clauses are data |
| 2. Inspectability | PASS | `aimPull` on the board entry; `want_aim_set_out` carries `journeyScore` and `beatScore`; receipt kind `aim` cites the minting event |
| 3. Determinism | PASS | "No random draw anywhere"; ties by heat, then priority, then edge id |
| 4. Fail-soft | PASS | Fail-soft table covers a dead or missing person, missing event, non-finite heat, no path and missing lines |
| 5. Narrative over mechanical | PASS | Fit favours confrontation over pleasantry; threat-aware journeys; a chase can go cold |
| 6. Additive over destructive | PASS-with-note | New files, optional fields, one trace member. The culprit lookup is rerouted through the reader and fixed-seed boards change; nothing is removed |
| 7. Performance budget | PASS-with-note | Reader cached per tick and limited to holders of event-born wants; "Not yet measured", no tick-time budget set; each slice measures 400-tick time |

NFP AUDIT: PASS-with-notes

### Three-pillar audit

Engine, Content and UI each present-and-substantive. No missing required sections ("Tick phases" and "PRNG callouts" are folded into one subsection; Attachment content is N/A). Wiring connects each module to phase, surface, state, trace and debug visibility. Substrate check passes: every row extends or reads an inventory entry; the journey reuses the appointments regime; no green-field duplication (the nearest name, war aims, is a different domain). PILLAR AUDIT: PASS

### Vision audit

No contradictions found. North star and core loop confirmed; non-negotiables confirmed; tensions 4 and 5 extended. Two notes: set-out line volume leans on the legibility-against-noise tension, answered by grouped rows, the fog filter and a kill criterion; the plan does not cite the taste profile, so that check rests on the plan's own register (plain lines, no numbers). VISION AUDIT: PASS-with-notes
