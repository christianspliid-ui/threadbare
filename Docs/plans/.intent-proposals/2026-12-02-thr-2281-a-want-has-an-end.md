# Action Proposal — A want has an end (THR-2281)

## intent_quote

> "Yes, all of it in order" — Christian, chat, 2026-12-02, approving the five-piece proposal "Wants with an aim and an end", of which this is piece 4, as recorded in the ticket body.

Ticket title (filed from that approval): "Design: a want has an end — event-born wants and grudges close on a deed, and the chronicle says how (piece 4)".

Ticket "What the design must settle" (verbatim):
> * **Engine.** Deed conditions for the event-minted and grievance templates (`EVENT_MINTED_AMBITION_TEMPLATES`, `GRIEVANCE_AMBITION_TEMPLATES`, about ten). Which existing `GraphCondition` types serve, and which few new ones are needed: the culprit brought low short of death (unseated, ruined, a holding retaken), the home still standing after a span, the wonder's place reached. An unanswered ending when a grievance cools, distinct from completion. Whether a want held by a mortal who never decides should be minted at all, or minted and marked as mood only.
> * **Content.** Milestone and ending prose per template, including the unanswered ending. One chronicle line per ending.
> * **UI.** How an ending reads on the sheet's Story list and in the chronicle. No new surface expected.
> * **Scope line.** Event-born wants and grievances only. Everyday wants (greatest healer, arcane enlightenment) are piece 5 and need their own design.

Ticket Done-when (verbatim):
> * A plan doc passes the design-governance checklist and the intent judge, and names its build tickets with coordination blocks.
> * It states targets for the census's "ends" and "open wants" readings (THR-2278).

Standing default from the same approval (not vetoed): a want born of harm grips hard while fresh and loosens as it cools.

## scope (what this plan does)

It designs how the nine event-born and grievance ambition templates close. Each gets an ordered list of named endings held in one data table; one writer closes the `pursues` edge and records which ending fired and which deed earned it; four new graph conditions read the harm records the world already writes; every event-born want carries heat and cools on the grievance curve; a want minted on a mortal who never decides is held as a mood; a holder's death ends their wants. The sheet's Story list, the arc strip and the chronicle each say the ending in one sentence. It names five build tickets and the census readings each must move.

## scope (what this plan does NOT do — explicit non-goals)

- It does not design aim: which person or place a want steers its holder toward, or how hard it grips. That is THR-2280. The plan lists five points where the two must agree.
- It does not touch everyday wants (piece 5).
- It does not add mint rules, node types, edge types or a fourth ambition status.
- It does not change `ambition_fulfill_destiny` or wire `settleGrievance`.
- It does not change encounter scoring (THR-2279 owns it).
- It does not add a player control over endings.
- It writes no `src/`: this is a plan doc.

## impact_class

Reversible.

## evidence cited

- **Linear issue:** THR-2281 (census THR-2278; scoring repairs THR-2279; aim design THR-2280)
- **Vision premises invoked:** `TheFantasyWorldSimulator/Vision/` north star, core loop, non-negotiables 1, 3, 4, tensions 4 and 5; design brief principles 1, 3 and 5.
- **UL terms touched:** Grievance, Grudge, Heat (widened to every event-born want), Ambition. New terms **Ending** and **Mood** need a `UL-proposal` issue, which the plan's Done-when files.
- **Canon pages consulted:** `Docs/canon/design-governance.md`, `Docs/canon/rulebook-quick-reference.md`, `Docs/game-design/laws.md` (Laws 9, 10, 13, 15, 22, 42, 43, 45), `Docs/design-brief.md`, `Docs/ops/player-complaint-classes.md`, `Docs/ubiquitous-language/Agents.md`
- **Prior plan docs this builds on:** the approved proposal (linked in the ticket); the THR-726 and THR-1298 code as merged
- **Rejected approaches considered and dismissed:** see the plan § Decisions and the brainstorm companion

## load-bearing decisions touched

- "Everything is a graph node/edge" and "Relationships are graph edges": the ending is recorded on the existing `pursues` edge; the deed is the existing `event` node; the grudge is the existing `hostile_to` edge.
- "No inventing node types": none added.
- "The world graph is mutated in place": edge property writes go through the existing touch calls; no identity-keyed detection added.

## high-impact files touched (from Codesight)

`src/types/trace.ts` (148 importers; two additive union members). The plan has a Blast Radius section.

## kill criteria

See the plan § Kill criteria: fewer than a quarter of ended grievances ending on a deed after slice 1; vendettas passing the share ceiling; slice 4 saturating the spotlight pull; ending lines reported as noise in a cold playtest. Each names its first response.

## explicit user sign-off

Not required (Reversible).

## author notes for the judge

- Three calls in the plan are creative and were made under "decide and invite a veto" rather than put to Christian as a question first: proportional answer, "outlived", and moods that kindle. They are flagged in the plan's § Decisions heading and the brainstorm. Judge whether any of them should have been a question.
- The ticket asks for "the culprit brought low short of death (unseated, ruined, a holding retaken)". The plan answers with one proportional condition over harm records plus `grievance_holding_retaken`, not separate "unseated" and "ruined" conditions. The brainstorm says why.
- The ticket asks for "the wonder's place reached". The plan uses a completed work in the want's name rather than a position check.
- Two of the nine templates (Avenge the Wrong, Flee the Ravaged Land) cannot reach their deed ending until the aim design lands. The plan says so and gives them a cooling ending in the meantime.
- THR-2279 is still In Dev. The census targets assume its repair to revenge targeting has landed.
- The plan is over 250 lines and carries `Plan-size-exempt:` as a multi-slice programme doc.
