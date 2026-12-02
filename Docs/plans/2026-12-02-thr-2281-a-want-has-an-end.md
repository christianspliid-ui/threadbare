> **title:** A want has an end — event-born wants and vendettas close on a deed, cool when nothing is done, and the sheet and chronicle say how (THR-2281)
> **linear_issue:** THR-2281
> **author:** Claude Code (design session)
> **created:** 2026-12-02
> **three_pillars:** Engine done (four slices) · Content done (ending table, sample lines) · UI done (sheet rows, arc strip, chronicle lines, no new surface)

Plan-size-exempt: multi-slice programme doc. Four build slices filed as their own tickets; they share one ending table, one constants table and one player-text table, so splitting the doc would restate all three four times.

# A want has an end (THR-2281)

*A want born from a world event should close because something happened: the culprit was brought low, the home held or fell, the new town was founded, or nothing was done and the anger went cold. Today it closes when its holder is skilled enough, or silently. This plan gives each of the nine event-born wants a short list of named endings, one writer that closes them, and one line each on the sheet and in the chronicle.*

## Why this is load-bearing

Christian approved "Wants with an aim and an end" on 2026-12-02 ("Yes, all of it in order"); this is piece 4. The census baseline ([THR-2278](https://linear.app/threadbare/issue/THR-2278) comment, seeds 42 and 99, 400 ticks) reads: grievances ended by the culprit's end, 0 in both worlds; conditions met at completion, 5 deed against 18 skill-or-trait and 4 against 25; active wants with no milestone, 93.8% and 96.1%. A player following a wronged mortal reads a vow, then reads nothing: the vow completes on a Reach threshold with the culprit untouched, or cools with no line at all. Design-brief principle 3 (failure is plot) and Law 22 (no outcome is dead air) both fail at the exact point an arc should pay off.

## Substrate inventory

Measured on main @ 00246b82. Inventory system: **Ambitions & Undertakings** (🟢 ACTIVE) and the `grievance` module group (🟢 ACTIVE). Nothing here is green-field; every row extends.

| Existing substrate | Status | Finding | This plan |
|---|---|---|---|
| `phaseAmbitionProgress` in `ambitionTick.ts`: the 15-tick walk over living individuals; `evaluateAmbitionProgress` in `ambitionLifecycle.ts` | 🟢 | Completes on `completion.requires` of N milestones. On `ambition_seek_revenge` three of four milestones are `agent_reach_above`, so a capable avenger completes on the first pass. The chronicle line is always `completionProse[0]` or `abandonmentProse[0]`, whichever trigger fired. The dead are skipped, so a dead holder's edge stays `active` for ever. | **extends**: an ending table decides closure for the nine templates; everything else is unchanged |
| `decayGrievance` / `demoteGrievanceToGrudge` in `grievanceLifecycle.ts` | 🟢 | A cooled vendetta closes as `abandoned`, writes the grudge edge and a trace, and emits **no** `TickEvent`. The player is never told. | **extends**: the cooling exit becomes a named ending with a line |
| Satisfaction door, `strategicActionLifecycle.ts` (`findGrievanceForAmbitionTemplate` → `satisfyGrievance`) | 🟢 | **Any** completed work under the grievance's ambition closes it as `completed`, whoever it landed on and whether or not it did harm (an informant cultivated closes a blood vow). It stamps `answersGrievance` on the outcome node even when the victim was a bystander, which suppresses that bystander's own grievance. No `TickEvent`. | **tightens**: only harm that lands on the culprit counts, and it must weigh as much as the wrong |
| `grievance_culprit_eliminated` in `graphConditions.ts` | 🟢 | Works; never fired in either baseline world. Does not tell the avenger's hand from anyone else's. | **keeps**, and adds a sibling that reads who struck |
| `createUndertakingOutcomeNode` (`undertakingOutcomeNode.ts`): durable `event` nodes for every harm from a work, a fight (`fightEnding.ts`) or a battle (`battleAftermath.ts`), with `culpritAgentId`, `victimAgentId`, `targetNodeId`, `harmClass`, `harmMagnitude`, `tick` | 🟢 | Already records exactly "who did what harm to whom, when". Nothing reads it to close a want. No code removes event nodes. | **reads**: the deed conditions are queries over these nodes |
| `heat` on a grievance edge; `getGrievanceHeatWord` (burning · hot · cooling) | 🟢 | Only grievances carry heat. The six soft event-born wants never cool, so they stay open for the life of the world. | **widens**: every event-born want carries heat |
| `mintAmbitionsFromEvents`; tier rule in `resolveGrievanceDisposition` (an ambient victim gets a grudge, never a drive) | 🟢 | Soft wants are minted on anyone. Baseline: 17 of 118 and 18 of 95 minted wants sit on spotlight mortals. The rest can never act on them. | **extends**: a non-deciding holder carries the want as a mood |
| `getCompletedAmbitions` (`agentDetail.ts`) → `completedAmbitions` rows (`personRows.ts`) and `agentArc.ts` ("Saw Seek Revenge through.") | 🟢 | Shows completed wants by display name only. Abandoned wants never appear on the sheet. | **extends**: the row is the ending's own sentence, for both outcomes |
| `settleGrievance` (no caller) · `ambition_fulfill_destiny` (assigned only by the Ducal Nativity encounter, closes on traits that encounter writes) | 🟠 / 🟢 | Out of scope. | **untouched** |

## Decisions (made in this design session; veto in chat)

1. **A want ends by one named ending.** Each of the nine templates gets an ordered list of endings. An ending has an id, an outcome (`completed` or `abandoned`, the two existing closed statuses, no third), and a trigger: a deed condition, the cooling exit, or a completed work in the want's name. The first ending whose trigger holds closes the want. For these nine templates the `completion` N-of-M rule no longer closes anything and the skill milestones stay as beats on the way (their toasts are unchanged).
2. **An answer must weigh as much as the wrong.** Harm the avenger does to the culprit is summed on the existing `HARM_MAGNITUDE_BY_CLASS` scale. The vow is kept when the sum reaches the founding harm's magnitude times `GRIEVANCE_ANSWER_RATIO` (1.0). A seizure (0.6) is answered by a razing (0.8). A killing (1.0) is not answered by cutting a trade tie (0.5); that is a first blow, and the vow stays. Rejected: any harm closes it (today's rule; makes a blood vow cheap).
3. **Who struck matters.** The culprit dead by the avenger's hand, the culprit brought low, and the culprit dead by another's hand are three different endings with three different lines. The first two are a vow kept (`completed`). The third is a vow that was never kept (`abandoned`, where today it reads as completed), and it leaves no grudge.
4. **Every event-born want cools.** Soft wants get the heat a grievance already has, on the same decay and the same three words. At the floor a want ends by its template's cooling ending. For a vendetta that is "went cold, the grudge stays". For Protect the Home it is a quiet success: the fear passed and the home still stands. Rejected: a fixed lifespan per template (a second timing concept beside heat; Law 43).
5. **A want does not cool while its holder is at work on it.** No decay on a pass where a project in the want's name is in progress. Otherwise a vow can go cold mid-siege.
6. **A background mortal carries a mood, not a want.** A mortal who never decides holds the minted want marked as a mood: shown on their sheet, cooling like any other, ending without a chronicle line. If they become a deciding mortal while it is still warm, the mood kindles into a want. This follows the existing grudge rule and Law 45. Rejected: not minting (loses the reason a background mortal feels as they do, and loses the kindling); leaving it as a full want (a promise the world cannot keep).
7. **A want its holder cannot act on gets the means.** Rebuild from Ashes and Found Something New carry no strategic profile, so no work is ever started in their name. Slice 4 gives each a profile from existing cells. Avenge the Wrong and Flee the Ravaged Land wait on the aim design ([THR-2280](https://linear.app/threadbare/issue/THR-2280)); see § Where this must agree with the aim design.
8. **A holder who dies ends the want.** Their open edges close as `abandoned` with their own ending and line.

## Engine pillar

### The ending table

Endings are checked in the order listed. "Struck" is `grievance_culprit_struck` (new); "work" is a completed work in the want's name.

| Template | Ending id | Outcome | Trigger |
|---|---|---|---|
| `ambition_seek_revenge`, `ambition_avenge_fallen`, `ambition_avenge_the_wrong` | **by_own_hand** | completed | struck, `harmClasses: ['named_death']`: the holder's own harm killed the culprit |
| | **outlived** | abandoned | `grievance_culprit_eliminated`; writes no grudge (there is no one left to hold it against) |
| | **answered** | completed | struck: summed harm on the culprit ≥ founding harm × `GRIEVANCE_ANSWER_RATIO` |
| | **forgave** | abandoned | the template's existing forgiveness or hope trait trigger |
| | **went_cold** | abandoned | cooling; writes the grudge edge as today |
| `ambition_reclaim_homeland` | **retaken** | completed | `grievance_holding_retaken` (new) |
| | **settled_elsewhere** | abandoned | existing `agent_away_from_origin` trigger |
| | **went_cold** | abandoned | cooling; grudge edge |
| `ambition_protect_the_home` | **fell** | abandoned | `agent_home_struck` (new) |
| | **warded** | completed | existing `agent_home_has_place` (`city-walls`) |
| | **kept_watch** | completed | cooling |
| `ambition_flee_the_ravaged_land` | **gone** | completed | `agent_left_minting_site` (new), `minTicks: SETTLED_DWELL_TICKS` |
| | **stayed** | abandoned | existing `agent_settled_since` trigger, or cooling |
| `ambition_rebuild_from_ashes` | **rebuilt** | completed | work |
| | **left_in_ruins** | abandoned | cooling, or the existing `agent_reach_below` trigger |
| `ambition_found_anew` | **founded** | completed | existing `agent_controls_location` with `foundedBySelf`, widened with `sinceWindow` |
| | **never_founded** | abandoned | cooling, or the existing hope-vice trigger |
| `ambition_chase_the_wonder` | **found_it** | completed | work |
| | **lost_it** | abandoned | cooling, or the existing `agent_reach_below` trigger |

Three endings are the system's and apply to any of the nine, all `abandoned`: **displaced** (existing `displaced_by_grievance`), **replaced** (a heavier harm took the grievance slot; grudge edge as today) and **died** (decision 8). Kindling is not an ending (see moods).

### Systems design

- **One writer.** `closeWant()` (new, in `src/engine/wantEndings.ts`) is the only code that closes an event-born `pursues` edge. It writes `status`, `resolvedTick`, `endedBy`, and `endedByEventId` when a deed node exists; writes the grudge edge for **went_cold** and **replaced** through the existing `writeGrudge`; emits the trace; and returns the `TickEvent`, or none for a mood. `demoteGrievanceToGrudge`, the displacement block in `ambitionTick.ts`, and the satisfaction door all call it. `abandonedReason` keeps being written beside `endedBy`.
- **One rule, two call sites.** `evaluateWantEndings()` (new) is called from the milestone pass in place of the N-of-M check for these templates, and from the work-completion site in `strategicActionLifecycle.ts` right after the outcome node is written, so a deed and the ending it earns share a tick. The second call is the only one that can satisfy a "work" ending. An edge already closed is a no-op.
- **The tightened door.** At work completion, `answersGrievance` is stamped only when the harm's victim is the grievance's culprit. Chain depth, the overshoot rule and the beast rule (`grievanceClosesOnCompletion`) are unchanged. A harm on a bystander no longer closes anything and no longer suppresses that bystander's own grievance.
- **Heat for every event-born want.** The mint lane writes `heat` on every minted edge: the harm's magnitude for a harm (as now), times `WANT_HEAT_WITNESS_SCALE` for a witness; `WANT_HEAT_BY_MINT_CLASS` for an encounter-born want. `decayGrievance` is generalised to every edge that carries `heat` and skips the pass when the holder has a project in progress with that `ambitionId` (decision 5).
- **Moods.** After `assignAmbitionToActor` (which may already have pulled the holder into the spotlight), a holder who is not `isAutonomousDecisionActor` gets `mood: true` on the edge. A mood is evaluated, cools and ends exactly like a want, but `closeWant()` returns no event for it. On the milestone pass, a mood whose holder now decides is kindled: `mood` is removed, heat is raised to at least `WANT_KINDLE_HEAT_FLOOR`, and one toast-channel `ambition_assigned` event is emitted. A mood still fills a want slot, as the same edge does today.
- **The dead.** The pass stops filtering the gone before the edge walk: a gone actor's active event-born edges close as **died**; nothing else runs for them.

### Graph nodes / edges

No new node or edge type. Additive properties on the `pursues` edge (`PursuesEdgeProperties`): `endedBy`, `endedByEventId`, `mood`; `heat` now appears on non-grievance edges. `endedByEventId` is a property and not an edge for three reasons: an edge cannot point at an edge, and the fact belongs to this one `pursues` edge; `mintedByEventId` on the same edge is the precedent; and the relationship itself is already in the graph as the holder's `participated_in` edge to the deed node, so the property is a provenance pointer for the sheet link and the trace, never the only record. Four new `GraphCondition` members and one widened:

| Condition | Reads | Fails soft to |
|---|---|---|
| `grievance_culprit_struck` `{ harmClasses? }` | The holder's `participated_in` edges to `undertaking_outcome` nodes with `culpritAgentId` = holder, `tick` ≥ window start, and `victimAgentId` or `targetNodeId` = the edge's `culpritAgentId`. With `harmClasses`, any one such node of a listed class. Without, the summed `harmMagnitude` against the edge's `harmMagnitude` × `GRIEVANCE_ANSWER_RATIO`. | `false` with no edge context, no culprit, or no founding magnitude |
| `grievance_holding_retaken` | The minting event's `targetNodeId` (through `mintedByEventId`); true when the holder `owns` or `controls` it. | `false` when the event or the holding is gone |
| `agent_home_struck` | The holder's home settlement (the rule `agent_home_has_place` uses): an incoming `occurred_at` from an outcome node of class `property_destroyed` or `holding_seized` at or after window start, or a recorded origin whose node no longer exists. | `false` with no home recorded |
| `agent_left_minting_site` `{ minTicks }` | Residence dwell (as `agent_settled_since`) at a position that is not the minting event's site or inside it. | `false` with no clock, no site, or no residence |
| `agent_controls_location` + `sinceWindow?` | As today, and the `constructed_by` edge's `tick` ≥ window start. | unchanged |

### Tick phases · Resolution · PRNG

No new phase: everything rides `phaseAmbitionProgress` (every `MILESTONE_CHECK_INTERVAL`) and the existing work-completion site. Resolution is deterministic comparisons; ties in the ending list resolve by authored order. **No random draw anywhere** (Laws 1 to 8 not engaged).

## Content pillar

### Data tables

`WANT_ENDINGS` (new, in `src/data/want-endings.ts`): template id → ordered endings, each with `id`, `outcome`, trigger, `chronicle` (lines) and `storyRow`. It lives outside `ambition-templates.ts` on purpose: that file is where the aim design's builds will work. A grouped cooling line (§ How often an ending line fires) is one more row per minting class. Tokens: `{name}`, the pronoun tokens `resolveAmbitionProseFor` already fills, `{culprit}`, `{place}`, `{holding}`, `{deed}` (the outcome node's name or the work's deed phrase). Each token has a worded fallback ("the one who wronged them", "the place it happened", "what was taken"), so no line ever renders a raw token or an id.

### Prose tables

The ticket's "milestone prose per template" is met by the templates' existing milestone lines, which stay unchanged; no new milestone prose is owed. Slices 1 and 2 ship the sample lines in § Player-facing text as the working set. A prose-pipeline pass (ticket 5) then writes two to three variants per ending and a deed clause per harm class. `completionProse` and `abandonmentProse` stay on the templates as the fallback when a template has no ending row.

### Encounter templates · Attachment content

N/A. No encounter or attachment is added. The settlement encounter family that would call `settleGrievance` stays future content.

## UI pillar

*Screenshot tool: Playwright (DOM). Nothing here is WebGL.*

### Player-facing display

No new surface. Three existing ones change what they say:

- **Sheet → Story list** (`completedAmbitions` in `personRows.ts`): one row per ended want, both outcomes, newest first, the row text being the ending's `storyRow`. Names in a row are links (the culprit, the place, the deed's event). Everyday wants keep today's display-name row.
- **Sheet → Ambitions cards** (`ambitions` in `personRows.ts`): a soft event-born want gains the heat word on its "Born of" line; a mood shows the kind word "Carried, not pursued" in place of the priority word.
- **Arc strip** (`agentArc.ts`): the ended-want entry uses the same `storyRow`, for both outcomes.
- **Chronicle and alerts**: one line per ending for a deciding mortal, through the existing `ambition_completed` and `ambition_abandoned` events.

### Player-facing text

Rendered samples, with Lirik and the Captain of The Shattered Sanctum from the proposal.

| Surface | Exact text the player reads | Complaint class | How the player understands it |
|---|---|---|---|
| Chronicle, **answered** | "With that, Lirik's vow against the Captain of The Shattered Sanctum is kept. The Rangers' Hall lies razed." | PC-5 | Opens "With that," because the razing has its own line on the same tick; the two read as cause and consequence, not as a repeat |
| Chronicle, **by_own_hand** | "With that, Lirik's vow against the Captain of The Shattered Sanctum is kept. Nothing is lighter for it." | PC-5 | The killing has its own line on the same tick; this line says only what it meant for the vow |
| Chronicle, **outlived** | "It was not Lirik's hand. The vow against the Captain of The Shattered Sanctum has no one left to fall on." | PC-5 | The death has its own line; this one adds whose hand it was not, and lands on the next pass, never on the death's tick |
| Chronicle, **went_cold** | "Lirik's vow against the Captain of The Shattered Sanctum has gone cold with nothing done. The grudge stays." | PC-6 | "The grudge stays" matches the Blood row the same sheet already shows |
| Chronicle, **retaken** | "Lirik has taken Grey Cathedral back from the Captain of The Shattered Sanctum." | none | |
| Chronicle, **fell** / **kept_watch** | "Thornhaven fell while Mara kept watch over it." / "The fear has passed and Thornhaven still stands. Mara stands the watch down." | none | |
| Chronicle, **gone** / **stayed** | "Hesk has made a life far from Dunmar." / "Hesk meant to leave Dunmar, and stayed." | none | |
| Chronicle, **rebuilt** / **founded** / **found_it** | "Where Dunmar burned, Hesk has raised the Saltway Mill." / "Hesk has founded Newhaven." / "Sella followed the wonder as far as the Glass Tor." | none | |
| Chronicle, **forgave** | "Lirik has let go of what the Captain of The Shattered Sanctum did. There is no vow now, and no grudge." | none | |
| Chronicle, **settled_elsewhere** | "Lirik has made a home far from Grey Cathedral, and no longer means to take it back." | none | |
| Chronicle, **warded** | "Thornhaven has its walls. Mara's watch is answered in stone." | none | |
| Chronicle, **left_in_ruins** / **never_founded** / **lost_it** | "Hesk has left the ruin of Dunmar as it is." / "Hesk spoke of a new town and never raised it." / "Sella has stopped following the wonder." | none | |
| Chronicle, **displaced** | "What the Captain of The Shattered Sanctum did has driven all else from Mara's mind. The watch over Thornhaven is set aside." | PC-1 | Says in a sentence why a want the player was reading has gone: a wrong outranks it |
| Chronicle, **replaced** | "A worse wrong has taken the place of Lirik's vow against the Captain of The Shattered Sanctum: it is Orsk the Flayer that Lirik means to answer now. The grudge against the Captain stays." | PC-1, PC-6 | Names both culprits, so the new vendetta card and the Blood row for the old grudge both make sense |
| Chronicle, **died** | "Lirik's vow against the Captain of The Shattered Sanctum died with them, unkept." · two or more: "Lirik's vow against the Captain of The Shattered Sanctum died with them, unkept, and one thing more besides." | PC-5 | One line per dead holder however many wants they held; it names the hottest and never restates the death |
| Story row, per ending | "Kept the vow against the Captain of The Shattered Sanctum: razed the Rangers' Hall." · "Killed the Captain, and kept the vow." · "Outlived the Captain. The vow was never kept." · "Let the vow against the Captain go cold. The grudge stays." · "Took Grey Cathedral back." · "Kept watch over Thornhaven until the fear passed." · "Thornhaven fell on their watch." · "Left Dunmar for good." · "Meant to leave Dunmar, and stayed." · "Raised the Saltway Mill where Dunmar burned." · "Left the ruin of Dunmar as it was." · "Founded Newhaven." · "Spoke of a new town and never raised it." · "Followed the wonder to the Glass Tor." · "Stopped following the wonder." · "Forgave the Captain." · "Saw Thornhaven walled." · "Made a home elsewhere and let Grey Cathedral go." · "Set the watch over Thornhaven aside when the Captain wronged them." · "Set the vow against the Captain aside for a worse wrong, done by Orsk the Flayer. The grudge stays." · "Died with it unkept." | PC-3, PC-6 | Row and chronicle line come from the same ending id in one table, so they cannot disagree; fallbacks are words |
| Story list label | "Ambitions, and how they ended" (was "Completed ambitions") | none | |
| Story list, empty | "Lirik has no ambition behind them yet." | none | |
| Ambitions card line, soft want | "Born of the bloodshed at Thornhaven — hot" | PC-1 | Heat word tooltip, same as a vendetta's: "How fresh this is. Burning, then hot, then cooling; when it cools with nothing done, it ends." |
| Ambitions card kind word, mood | "Carried, not pursued" | PC-1 | Tooltip: "Mara feels this but does not act on it. A mortal who makes their own choices would." |
| Toast, kindled | "Mara takes up what she had only carried: Protect the Home." | PC-4 | Says the change happened and why it now matters |

Every ending in § The ending table has a chronicle line and a Story row above; none is left to the template fallback. No surface prints the status word: the alert carries the event's icon (the existing discovery icon for a `completed` ending, the dilemma icon for an `abandoned` one), the Story list label no longer says "Completed", and the arc strip prints the Story row in place of today's "Saw … through." So "Outlived the Captain. The vow was never kept." never sits beside a word that says it was fulfilled.

### How often an ending line fires (PC-5)

- **Volume.** Only a deciding mortal's ending raises a line. The baseline worlds hold 17 and 18 minted wants on deciding mortals and about 13 vendettas each, so a 400-tick world (33 days) produces at most about thirty ending lines, near one a day across the whole world. The player sees fewer: an ending line is an ordinary alert, so the existing threading gate and fog filter (`resolveEventRouting`, `filterEventsByVisibility`) drop it for a mortal the player neither follows nor can see. The sheet row is always written.
- **Where it lands.** A News row, then the Chronicle. Never a popup and never a halt.
- **What thins it.** A deed ending is one line on the tick of its deed. Cooling endings can arrive together, because wants minted by one event open at the same heat and reach the floor on the same pass. When `WANT_ENDING_GROUP_MIN` (3) or more wants minted by the same event cool on one pass, they share one line and each holder still gets their own sheet row.
- **A deed or a death that already has a line.** **answered** and **by_own_hand** fire on the tick of the deed, which has its own line, so both open "With that," and say only what the deed meant for the vow. **outlived** is found on the next pass and says only whose hand it was not. **died** raises one line per dead holder, naming the hottest want and counting the rest in words; each want still gets its own sheet row.
- **Ten at once, quoted.** Ten wants cooling on one pass from two events read as two lines: "The bloodshed at Thornhaven has gone quiet. Lirik, Mara and three others have let it lie." and "The fire at Dunmar is behind them now. Hesk, Sella and three others have let it go."
- **The kindle toast.** At most one per mortal per pass. A mortal who kindles two moods at once gets one toast naming the hotter: "Mara takes up what she had only carried: Protect the Home, and one thing more."

### UI Laws engaged

Law 13/14 (words, never numerals or ids: heat stays three words, tokens fall back to words), Law 21 (the culprit, place and deed in a row are links), Law 1 and 37 as on the existing sheet rows, Law 56 (every ending line is backed by the edge write that `closeWant()` made). No new layout, so Law 33 is not newly engaged.

### Playtest signal

A tester who follows a mortal holding a vendetta can say, from the sheet alone, whether the vow was kept, how, and against whom; and a tester who sees a vow go cold can say that nothing was done. No tester reports the same ending told twice, or ending lines arriving faster than they could read them.

### Event notifications · Debug · Map

Events: `ambition_completed` (significance `WANT_ENDING_SIGNIFICANCE.completed`) and `ambition_abandoned` (`.abandoned`), alert channel then chronicle, as today; none for a mood (Law 15: lines, never interrupts). Debug: `getGrievances` on the debug bridge gains `endedBy` and `endedByEventId`; the trace viewer shows `want_ended`. HexMapV2: N/A, no signifier.

## Where this must agree with the aim design (THR-2280)

1. **The subject of a want.** Endings bind through fields the edge already has: `culpritAgentId` and `mintedByEventId` (the event node gives the site and the holding). If the aim design stamps an aim on the edge, it must keep those two readable or update the four conditions above in the same change.
2. **Avenge the Wrong has no culprit today.** It is encounter-born and its edge names nobody, so only **forgave** and **went_cold** are reachable. If the aim design gives it a culprit, writing `culpritAgentId` and `harmMagnitude` on the edge is enough: the vengeance endings then apply with no change here.
3. **Flee needs the lean away.** **gone** needs the holder to move. Nothing moves a mortal for a want today; that lean is the aim design's.
4. **One heat.** The grip the aim design builds should read the same `heat` on the same edge, for soft wants as for grievances, so that "grips while fresh, loosens as it cools" and "ends when cold" are one curve.
5. **Build order.** Both designs' builds edit `ambitionTick.ts`. Slices 1 to 3 here go first or last as a block, never interleaved.

## Census targets

Read with `npm run census:coherence`, seeds 42 and 99, 400 ticks, after [THR-2279](https://linear.app/threadbare/issue/THR-2279) and the named slice. Slice 1 adds three readings to the script (split by event-born and everyday; endings by id; moods).

| Reading | Baseline | Target | After |
|---|---|---|---|
| Grievances that ended on a deed against the culprit, or the culprit's death | 0 and 0 | at least half of ended grievances in each world | slice 1 |
| Event-born wants completed on skill-or-trait conditions alone | most of them | none, by construction | slice 2 |
| Ended event-born wants that carry an ending id | none | all | slice 2 |
| Event-born wants on deciding mortals, open and older than 240 ticks with no work in progress | most | none, by construction (the longest idle life is 225 ticks) | slice 2 |
| Ended event-born wants on deciding mortals that ended on a deed rather than cold | n/a | at least a third in each world | slice 4 |
| Minted wants held as full wants by mortals who never decide | 101 and 77 | none | slice 3 |
| "Active wants with no milestone", all wants | 93.8% and 96.1% | reported, not targeted: everyday wants dominate it and are piece 5 | — |
| Vendettas as a share of active wants | under `GRIEVANCE_SHARE_CEILING` | still under it | slice 1 |

## Interface impact

| Contract | Action |
|---|---|
| `ambition-progress-milestones` | **extend**: ending evaluation for the nine templates; consumer unchanged |
| `ambition-completed-history` | **extend**: producer writes `endedBy`; consumers `getCompletedAmbitions`, `completedAmbitions` rows, `agentArc.ts` read it |
| `world-events-mint-ambitions` | **extend**: heat and `mood` written at mint; read by the cooling pass and the sheet |
| `grievance-reaches-the-mortal-sheet` · `agent-grudge-reaches-the-mortal-sheet` · `minted-ambition-provenance` · `alert-channel-to-chronicle` · `hunt-completion-defers-grievance` · `grievance-opens-hunt-door` | **preserve** |
| `ambition-player-visibility` | **extend**: the mood kind word, through the same intention-reading gate |
| `strategic-ambition-pulls-holder-into-spotlight` | **preserve**; slice 4 raises its volume (two more profiled templates) and measures it |
| `ambition-biases-encounter-choice` | **preserve**; the aim design owns it |
| (new) `want-ending-reaches-sheet-and-chronicle` | **add**: `closeWant()` → `endedBy` → Story row, arc strip, chronicle event. Registered in `scripts/interface-contracts.ts` by slice 1 |
| (new) `harm-on-culprit-answers-grievance` | **add**: outcome nodes → `grievance_culprit_struck` → `closeWant()`. Registered by slice 1 |

## Wiring

> See checklist: Docs/plans/wiring-checklist.md

| Module | Orchestrator phase | UI component | GameState field | Trace | Debug |
|---|---|---|---|---|---|
| `src/engine/wantEndings.ts` (new) | `phaseAmbitionProgress`; work completion in `strategicActionLifecycle.ts` | sheet Story list, arc strip, chronicle | `tickEvents` | `want_ended` | trace viewer; `getGrievances` |
| `src/data/want-endings.ts` (new) | read by the above | same | none | none | none |
| `graphConditions.ts` (four conditions) | via `evaluateGraphCondition` | none | none | none | condition unit tests |
| mood flag | mint lane and milestone pass in `ambitionTick.ts` | Ambitions card kind word | `tickEvents` (kindle toast) | `want_mood` | trace viewer |

Prose pipeline: lines pass through `resolveAmbitionProseFor`, as ambition lines do today. Player controls: none (Laws 9 and 10: the player never picks an ending).

## Constants table

| Constant | Default | Purpose |
|---|---|---|
| `GRIEVANCE_ANSWER_RATIO` (new) | 1.0 | Share of the founding harm the avenger's harm on the culprit must reach to keep the vow |
| `WANT_HEAT_BY_MINT_CLASS` (new) | violence 0.8 · severance 0.7 · upheaval 0.6 · hardship 0.6 · wonder 0.6 | Opening heat of an encounter-born want |
| `WANT_HEAT_WITNESS_SCALE` (new) | 0.75 | A witness opens cooler than the victim of the same harm |
| `WANT_KINDLE_HEAT_FLOOR` (new) | 0.5 | Least heat a kindled mood restarts at |
| `WANT_COOLS_WHILE_AT_WORK` (new) | `false` | Decision 5 as a switch |
| `WANT_ENDING_GROUP_MIN` (new) | 3 | Wants from one minting event cooling on one pass that share a single line |
| `WANT_ENDING_SIGNIFICANCE` (new) | completed 0.8 · abandoned 0.5 · a vendetta either way 0.7 | Chronicle weight of an ending line |
| `GRIEVANCE_HEAT_DECAY_PER_CHECK` · `GRIEVANCE_COOL_THRESHOLD` (existing) | 0.06 · 0.15 | Now the one cooling curve for every event-born want. Idle lives: 0.6 → 120 ticks (10 days), 0.8 → 165 (14), 1.0 → 225 (19) |

## Tracing

```ts
// WantEndedTrace (new) — one per closed event-born want, moods included
interface WantEndedTrace {
  category: 'want_ended';
  tick: number; summary: string;
  agentId: string; templateId: string;
  endedBy: string;                       // ending id
  outcome: 'completed' | 'abandoned';
  door: 'milestone_pass' | 'work_completion' | 'cooling' | 'displacement' | 'death';
  endedByEventId?: string;               // the deed's outcome node
  culpritAgentId?: string; heat?: number;
  answered?: number;                     // summed harm on the culprit, when the door read it
  mood: boolean;
}
// WantMoodTrace (new) — ONE aggregate per pass, never per agent
interface WantMoodTrace {
  category: 'want_mood';
  tick: number; summary: string;
  mintedAsMood: number; kindled: number; sampleAgentIds: string[];
}
```

`grievance_transition` keeps firing as today, so existing readers lose nothing.

## Fail-soft table

| Failure case | Fallback |
|---|---|
| A template has no row in `WANT_ENDINGS` | Today's N-of-M path and prose, unchanged |
| An ending row has no line | `completionProse[0]` or `abandonmentProse[0]`; then the display-name sentence the tick uses today |
| `mintedByEventId` names a node that is gone | The site and holding conditions read `false`; the want can still cool |
| Culprit node gone, or no `harmMagnitude` on the edge | The struck condition reads `false`; **went_cold** still closes it |
| A token has no value | Its worded fallback |
| Heat missing or not finite on an event-born edge | Treated as at the floor on the next pass: the want ends by its cooling ending rather than living for ever |
| `closeWant()` on an edge that is not `active` | No write, no event, no trace |
| Projects list absent from state | The at-work pause does not apply; the want cools |

## New names

- `closeWant()` and `evaluateWantEndings()` — the one writer and the one rule, in `src/engine/wantEndings.ts`
- `src/engine/wantEndings.ts` and `src/data/want-endings.ts` — the two new files
- `WantEnding` and `WANT_ENDINGS` — the ending type and table
- `grievance_culprit_struck`, `grievance_holding_retaken`, `agent_home_struck`, `agent_left_minting_site` — the four conditions
- `want_ended`, `want_mood`, `WantEndedTrace`, `WantMoodTrace` — the traces
- `GRIEVANCE_ANSWER_RATIO`, `WANT_HEAT_BY_MINT_CLASS`, `WANT_HEAT_WITNESS_SCALE`, `WANT_KINDLE_HEAT_FLOOR`, `WANT_COOLS_WHILE_AT_WORK`, `WANT_ENDING_GROUP_MIN`, `WANT_ENDING_SIGNIFICANCE` — the constants

## Blast Radius

| File | Importer count | Cascade-risk note |
|---|---|---|
| `src/types/trace.ts` | 148 | Two members added to the trace union. Additive; build payloads as typed consts (the `emitTrace` Omit-collapse trap the mint trace documents) |

`src/types/ambition.ts` (28 importers) gains union members: the exhaustive `switch` in `graphConditions.ts` is the one site that must handle them, and the compiler names it.

## Build tickets

| # | Ticket | Pillars | Blocked by |
|---|---|---|---|
| 1 | A vendetta ends on a deed: the ending spine (`closeWant()`, the table, `endedBy`), the three grievance templates plus Avenge the Wrong, the tightened door, the two grievance conditions, the dead, the Story row, arc strip and chronicle lines, the census readings | Engine · Content · UI | THR-2279 |
| 2 | Event-born wants cool and end: heat on every event-born want, the at-work pause, the five soft templates' endings, the two place conditions and `sinceWindow`, the heat word on the card | Engine · Content · UI | 1 |
| 3 | A background mortal carries a mood: the flag, quiet endings, kindling, the card kind word, the census reading | Engine · Content (two lines) · UI | 2 |
| 4 | The means to rebuild and to found: strategic profiles for the two templates from existing cells (`cell.create.place`, `cell.create.location`, `cell.control_claim.place`), measured on the census | Content · Engine N/A (data only) · UI N/A (the works already show) | 2 |
| 5 | Ending lines, written: variants and deed clauses through the prose pipeline | Content | 2 |

## Done when

- [x] Plan doc and brainstorm companion written; intent-judge verdict and forked audits recorded below.
- [x] Census targets stated (§ Census targets).
- [x] Build tickets 1 to 5 filed with coordination blocks (THR-2283, THR-2284, THR-2285, THR-2286, THR-2287); UL-proposal issue filed (THR-2288).

Each build ticket's Done-when adds: its census rows above, pasted for both seeds; the UL edits (**Grievance** § ways an account closes, **Heat** widened, new terms **Ending** and **Mood**) once the UL-proposal is accepted; the rulebook lines in § Rulebook impact; `interface-map` rows; and the UI evidence its size owes.

## Kill criteria

- Fewer than a quarter of ended grievances end on a deed after slice 1, in either world: lower `GRIEVANCE_ANSWER_RATIO` to 0.75 and re-read; if still under, the fault is aim, not ending, and goes to THR-2280.
- Vendettas pass `GRIEVANCE_SHARE_CEILING` because bystanders now hold their own grievances: raise `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`, as that constant's note already directs.
- Slice 4 pushes the spotlight-pull ledger to its overflow cap in both worlds: drop the profile from Found Something New first.
- A cold playtest reports ending lines as noise (PC-5): raise the chronicle threshold on `abandoned` endings before touching anything else.

## Coordination block

**Suggested model:** Fable or Opus for tickets 1 to 3 (the milestone pass and the completion site decide when every vendetta in the world closes); Sonnet for 4; the prose pipeline for 5.
**Parallel-safe with:** the aim design's plan stage. Ticket 5 with tickets 3 and 4 (it edits only `src/data/want-endings.ts`).
**Mutex with:** the aim design's builds on `ambitionTick.ts` (tickets 1 to 3) and on `ambition-templates.ts` (ticket 4); THR-2279 on the candidate ranking the targets depend on.

**Files to touch:** create `src/engine/wantEndings.ts`, `src/data/want-endings.ts`. Edit `src/types/ambition.ts`, `src/types/trace.ts`, `src/engine/graphConditions.ts`, `src/engine/ambitionLifecycle.ts`, `src/engine/ambitionTick.ts`, `src/engine/grievance/grievanceLifecycle.ts`, `src/engine/strategicActionLifecycle.ts`, `src/data/grievance-constants.ts`, `src/engine/agentDetail.ts`, `src/engine/agentArc.ts`, `src/engine/views/subjects/personRows.ts`, `src/data/person-sheet-words.ts`, `scripts/coherence-census.ts`, `src/data/ambition-templates.ts` (ticket 4 only).

## Notes for the executor

- Do not add a fourth `AmbitionStatus`. The sheet and arc readers partition on three; that is why a cooled vendetta is `abandoned` (see the note on `demoteGrievanceToGrudge`).
- The skill milestones stay on the nine templates and keep their toasts. Only their power to close the want is removed.
- `grievance_culprit_struck` walks one holder's `participated_in` edges, for grievance holders only. Do not scan event nodes by type.
- Fixed-seed behaviour changes are expected in every slice. Say so in the PR.
- `ambition_fulfill_destiny` and `settleGrievance` are out of scope.
- Slice 1's browser evidence confirms the alert icon on an `abandoned` ending does not read as a choice waiting on the player; if it does, give endings their own icon.
- Slice 4 measures the milestone pass before and after (the spotlight pull and the dead-holder walk are the two added costs).

## Three-pillar check

- [x] Engine pillar present: the ending table, one writer, four conditions, heat, moods
- [x] Content pillar present: the ending table as data, sample lines, the prose ticket
- [x] UI pillar present: Story rows, cards, arc strip, chronicle lines, with exact text
- [x] Wiring section connects them

## Vision audit

- [x] No Vision premise is contradicted. Checked against the design brief's six principles and the Laws that cite Vision: an ending is read as a sentence about a person, never a number (principle 1, 5); an unkept vow is a line and a standing grudge, not silence (principle 3, Law 22); the player never picks an ending and no ending interrupts (Laws 9, 10, 15); the world closes its own arcs whether or not the god acts (Law 13); a mood promises nothing the world will not do (Law 45); one cooling curve and one ending writer for nine templates (Laws 42, 43).
- [x] Checked against the Vision notebook in the repo (`TheFantasyWorldSimulator/Vision/`). North star: "a grudge carried" is named as the interior life a player must have witnessed, and "the pleasure is witnessing, not steering"; an ending line is the thing witnessed. Core loop: aftermath is "where consequences compound", and the scan "leaves most mortals alone"; endings arrive as News and Chronicle lines and never pull the camera or halt the clock. Non-negotiables 1 (influence, not command), 3 (prose, never numbers), 4 (edges before id fields; see § Graph nodes / edges) and 5 (brainstorm companion) hold. Tension 4 (legibility against mystery): the proportion rule is read through lines, never shown as a sum. Tension 5 (one story against breadth): moods keep the background cast felt without a line each. Taste profile: plain austere register for the lines; no numbers in UI.
- [x] No Vision edit is needed.

## Rulebook impact

- [ ] This plan does not change a rule of play (not ticked: it changes three)
- [x] It does, and `Docs/canon/rulebook.md` is updated in the PR of the slice that ships each rule (a plan PR changes no rule the game yet plays): "a vendetta is kept when the avenger's harm to the culprit weighs as much as the wrong; a culprit dead by another hand ends it unkept" (slice 1); "a want born of an event cools, and ends when cold unless its holder is at work on it" (slice 2); "a mortal who makes no choices carries such a want as a mood, which kindles if they come to make them" (slice 3). The quick reference mirrors the first.

> Brainstorm companion: `Docs/plans/2026-12-02-thr-2281-a-want-has-an-end-brainstorm.md`.

## NFP-compliance table

| NFP | Verdict | Note |
|-----|---------|------|
| 1. Tunability | PASS | Seven new named constants; the ending lists are data; the cooling curve reuses two existing constants |
| 2. Inspectability | PASS | `want_ended` names the ending, the door and the deed node; `endedBy` and `endedByEventId` stay on the edge as the causal trail |
| 3. Determinism | PASS | No random draw; authored order breaks ties |
| 4. Fail-soft | PASS | Every absence reads `false` or falls back to today's path (table above); the cooling exit guarantees closure |
| 5. Narrative over mechanical perfection | PASS | Who struck decides the line; a quiet watch counts as kept; a first blow does not close a blood vow |
| 6. Additive over destructive | PASS with note | New properties, union members and files. One behaviour is removed on purpose: a work that did not harm the culprit no longer closes a vendetta |
| 7. Performance budget | PASS | Rides the existing 15-tick walk; the struck condition is a walk over one holder's own event edges, for grievance holders only |

## Intent-judge verdict

**Allow** (2026-12-02, fourth run, cold context, Reversible confirmed, 0 gaps, 0 violations). Three earlier runs returned Revise and were fixed inline: run 1 asked for the ending-line volume answer (PC-5), the reason `endedByEventId` is a property, and a Vision audit against the in-repo notebook; run 2 asked what the player reads when an ending lands beside a deed or death line; run 3 asked for a quoted line for every ending and found "never kept" beside a `completed` status, which moved **outlived** to `abandoned`. Advisory notes carried to the executor: confirm in slice 1's browser evidence that the dilemma icon on an `abandoned` ending does not read as a pending choice; each filed build ticket carries its own coordination block.

## Forked-audit verdicts

*Generated by design-audit-pipeline — 2026-12-02. The three audits ran beside the third judge run; the only later edits were the added ending lines and the **outlived** status.*

### NFP audit

| NFP | Verdict | Evidence |
|-----|---------|----------|
| 1. Tunability | PASS | Seven new named constants; endings live in the `WANT_ENDINGS` data table; cooling reuses two existing constants |
| 2. Inspectability | PASS | `want_ended` carries ending id, door, deed node and summed harm; `endedBy` and `endedByEventId` stay on the edge; `want_mood` is aggregate only |
| 3. Determinism | PASS | "No random draw anywhere"; ties resolve by authored order |
| 4. Fail-soft | PASS | Eight-row fail-soft table; cooling guarantees closure |
| 5. Narrative over mechanical | PASS | Who struck picks the line; a first blow does not close a blood vow; a quiet watch counts as kept |
| 6. Additive over destructive | PASS-with-note | Two deliberate removals: N-of-M closure for nine templates, and the "any completed work closes a vendetta" door |
| 7. Performance budget | PASS-with-note | Rides the existing 15-tick walk; the plan states no measurement; slice 4 adds spotlight-pull volume and the dead-holder walk adds work |

NFP AUDIT: PASS-with-notes

### Three-pillar audit

Engine, Content and UI each present-and-substantive. No missing required sections. Wiring maps each module to orchestrator phase, UI component, GameState field, trace and debug surface. Substrate-existence check passes: every premise noun extends an inventory entry and no new name collides. PILLAR AUDIT: PASS

### Vision audit

No contradictions found. North star and core loop extended or confirmed; non-negotiables 1, 2, 3, 6, 7 confirmed. One near-miss, recorded as a reasoned exception: `endedByEventId` as an id-valued property against "graph edges, not property-bag relationships", argued in § Graph nodes / edges. VISION AUDIT: PASS-with-notes
