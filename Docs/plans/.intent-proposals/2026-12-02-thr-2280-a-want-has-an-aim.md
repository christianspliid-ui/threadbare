# Action Proposal — A want has an aim (THR-2280)

## intent_quote

> "Yes, all of it in order" — Christian, chat, 2026-12-02, approving the five-piece proposal "Wants with an aim and an end", of which this is piece 3, as recorded in the ticket body.

The proposal's promise for this piece (verbatim): "The avenger keeps turning up where the culprit is. The one who swore to protect a town stays near it."

Ticket title (filed from that approval): "Design: a want has an aim — an event-born want names the person or place it is about, and its holder leans toward scenes with them (piece 3)".

Ticket "What the design must settle" (verbatim):
> * **Engine.** What an event-minted or grievance `pursues` edge records as its aim. `culpritAgentId` and `targetNodeId` already exist on some edges; the mint lane knows the event's location. How the aim enters encounter choice: a pull toward encounters whose `targetAgentId` or location is the aim, on the decision board's one currency, as a named and traced term. How it interacts with novelty pressure and travel cost. Extend, do not green-field (`Docs/canon/systems-inventory.md` first).
> * **The grip.** Christian's ruling by non-veto on the proposal's default: a want born from harm grips hard while fresh and loosens as it cools; everyday wants only lean. Grievance `heat` already exists. Confirm he has not vetoed before building.
> * **Content.** The words for an aim on the sheet and in the motive receipt ("because of the seizure of Grey Cathedral" exists as `mintedByLabel`; the aim itself is not spoken today).
> * **UI.** Where the aim shows: the sheet's ambition line and the "why they chose this" receipt, through `intentionReading.ts`'s one rule for what the god may read. No new surface unless the plan shows the existing ones cannot carry it.
> * **Scope line.** Event-born wants and grievances only. The 21 everyday wants are piece 5.

Ticket Done-when (verbatim):
> * A plan doc passes the design-governance checklist and the intent judge, and names its build tickets with coordination blocks.
> * It states the target for the census's aim and alignment readings (THR-2278), with the variety it is willing to trade.

Coordinator's brief for this session (a colleague's request, not the user's words): the design must agree with the merged sibling design `Docs/plans/2026-12-02-thr-2281-a-want-has-an-end.md` and not contradict its three standing calls (a vow is kept only when the answer weighs as much as the wrong; a vow ends "outlived" if someone else kills the culprit; background mortals carry a want as a mood); judge by whether a character's pursuit reads as legible and motivated to the player.

## scope (what this plan does)

It designs how the nine event-born and grievance ambition templates steer their holder toward (or away from) the person or place they are about. One data table says each template's aim; one reader derives the aim from fields the `pursues` edge and its minting event already carry; one named multiplier (`aimPull`) weights scenes with the aimed person or at the aimed place on the decision board; one journey lets the holder set out for an aim that is out of reach, competing with other choices the way an appointment's journey does. Grip is the existing `heat`. The sheet's Ambitions card, the motive receipt and the News each gain one line. It names five build tickets and the census readings each must move, with limits on the variety it may cost.

## scope (what this plan does NOT do — explicit non-goals)

- It does not design endings (THR-2281, merged); it lists where the two agree.
- It does not touch everyday wants (piece 5), beyond naming the lean level they would start from.
- It does not add a node type, an edge type, a stored aim field, a second grip number, or a second movement path.
- It does not change the Reach pull (`ambitionBoost`), novelty, cooldowns, travel cost or the forecast window.
- It does not make the culprit react to being hunted.
- It adds no player control.
- It writes no `src/`: this is a plan doc.

## impact_class

Reversible.

## evidence cited

- **Linear issue:** THR-2280 (census THR-2278; scoring repairs THR-2279; ending design THR-2281 and its builds THR-2283 to THR-2288)
- **Vision premises invoked:** `TheFantasyWorldSimulator/Vision/` north star, core loop, non-negotiables 1, 3, 4, tensions 4 and 5.
- **UL terms touched:** Ambition, Grievance, Heat (gains "decides how hard the aim grips"). New term **Aim** needs a `UL-proposal` issue, which the plan files as ticket 5. "Grip" is deliberately not a term: it is what Heat does.
- **Canon pages consulted:** `Docs/canon/design-governance.md`, `Docs/canon/systems-inventory.md`, `Docs/canon/rulebook-quick-reference.md`, `Docs/game-design/laws.md` (Laws 9, 10, 13, 15, 20, 22, 24, 42, 43, 44, 45), `Docs/ops/player-complaint-classes.md`, `Docs/ubiquitous-language/Agents.md`
- **Prior plan docs this builds on:** `Docs/plans/2026-12-02-thr-2281-a-want-has-an-end.md`, `Docs/plans/2026-12-02-thr-2279-wants-steer-choices.md`, the approved proposal (linked in the ticket)
- **Rejected approaches considered and dismissed:** see the plan § Decisions and the brainstorm companion (stored aim; a stronger relocation lean; forced travel; a separate grip number; summed pulls; an equal pull on every scene with the culprit). CLAUDE.md's rejected "location-hop awareness" is not reintroduced: all distances are hex distances.

## load-bearing decisions touched

- "Everything is a graph node/edge" and "Relationships between entities are graph edges, not property fields": no aim field is added; the aim is read from the existing `pursues` edge and `event` node. `culpritAgentId`, an existing id-valued edge property, is newly written on one more template's edges; the journey memo is transient travel state beside `movementState`.
- "No inventing node types": none added.
- "Agent position is three-tier": journeys go to the place tier through the existing helpers.
- "Encounter awareness is hex-granular": nearness is hex distance; the distance matrix is not used.
- "The world graph is mutated in place": no identity-keyed detection is added.
- "Engine caches are owned per session": the per-tick reader cache is specified as per-tick, per holder; the executor must place it on the simulation runtime, not at module scope.

## high-impact files touched (from Codesight)

`src/types/trace.ts` (148 importers; one additive union member). The plan has a Blast Radius section that also lists `encounterScoring.ts` (37) and `decisionBoard.ts` (19).

## kill criteria

See the plan § Kill criteria: nearness under 20% after the journey pull is doubled; any variety limit passed in two of three worlds; a culprit hounded; set-out lines reported as noise; scenes with the culprit reading off-tone. Each names its first response.

## explicit user sign-off

Not required (Reversible).

## author notes for the judge

- The ticket asks "what the edge records as its aim". The plan's answer is "nothing new": the edge and its event already record person, site and holding, and the sibling design's endings bind through those same fields. I judged a derived aim safer than a stored copy. If you read the ticket as requiring a stored field, flag it.
- The ticket's title says the holder "leans toward scenes". The plan goes further: the holder can set out on a journey. The reason is measured (plan § Why): a scene with a person is only offered within two hexes, and avengers sit seven to seventeen hexes away, so a scene weight alone cannot keep the proposal's promise that "the avenger keeps turning up where the culprit is". The journey is chosen, never forced. I treated this as the *how* of an approved promise rather than a new creative fork, and will tell Christian plainly in chat with a veto invited.
- The numbers in the constants table are starting values and are not measured; the plan says so and makes each build ticket tune against the census targets. The baseline numbers are measured (a throwaway probe over three seeds, not committed).
- The two templates Flee and Avenge the Wrong did not occur on any deciding mortal in three measured worlds. The plan still gives them rows because the sibling design explicitly waits on this plan for their means, and a kindled mood can produce them.
- The tone gap (no scene is authored as a meeting between avenger and culprit) is handled by a fit weight plus a content ticket, not solved in the engine.
