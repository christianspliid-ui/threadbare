---
system: The world and rival gods
read_when: you change factions, towns, rival gods, world history, names, or what the world does by itself
code:
  - src/engine/dilemmaPhase.ts
  - src/engine/rival*.ts
  - src/engine/faction*.ts
  - src/engine/settlementEconomy/**
  - src/engine/chronicle*.ts
  - src/data/rival-content.ts
  - src/data/rival-schemes/**
  - src/data/faction-definitions.ts
  - src/data/culture-content.ts
  - src/engine/walksWithHer.ts
  - src/engine/companions.ts
  - src/engine/encounterSupportBundle.ts
---

# The world and rival gods

## What it is for

The canvas the scenes are painted on, and the atlas. Christian, 2026-12-04: "this living, breathing, simulated world"; "like in the old days when I opened an atlas book and just looked at the world and all the places and it just exhilarated my fantasy"; gods as "aspects of reality that mingle and interact and shape the world through convergences and conflicts".

Its job is to give scenes their cast, stakes and consequences, and to be worth browsing. It is not there to be watched: "the scenes ... are the meat and potatoes of the game, the rest is the canvas."

## How it connects

- **Everything is a graph node or edge**; relationships are edges. A new kind of thing in the world starts in `src/types/graph.ts`.
- **Factions, realms and towns act by themselves** every tick: they scheme, trade, build, fight. Their events are where scenes come from (a situation a held mortal walks into) and where a lost scene should leave its mark.
- **Towns** have their own slow economy. The god manipulates it with cards or makes holy sites; a claimed town pays essence (economy, map-and-places).
- **Rival gods** are procedural, never a fixed pantheon. Today they press on the god's places (contest, desecrate) and can be rebuked, and they answer loud cards: each one, on any step, raises the region's notice by a quarter and it fades between plays, so about the fifth in a row brings a rival's strike on the mortal and the notice falls back to half. They are the game's "gods as forces" and the natural source of pressure that scales with map size.
- **The Chronicle** records what happened; the world introduction, the ending and the seasons' lines are built from it.
- **Ties between people** (`relates_to`): when a mortal finishes something they may help, cheat or quarrel with somebody they know (`src/engine/dilemmaPhase.ts`). It warms or cools the tie, which grief, secrets, enemies and groups read. A person with no ties has no dealings; enemies never trust each other.
- **A place person can walk with her.** One a held mortal has stood with in two scenes joins her after a won story, under her own name, as a companion, and is then in the cast of every scene of hers; a grave loss sends her home. Feeds mortals: a small standing lift on one or two reaches (`src/engine/walksWithHer.ts`).
- **Names and history** are generated from short plain tables. A name that leaks a key or a concept word breaks the atlas faster than anything.
- **Noise.** Everything the world does can become a notice. The first year once had dozens of notices about places never seen. A world event reaches the player only when it touches something they hold or stand near.

## Decided

- 2026-12-04: the world is "a central character", with "interesting places and factions".
- 2026-12-17: the game should later scale "the game map size up with maybe the amount of AI opponents and civilizations in play". Rivals and civilizations are setup dials, so build them to hold at any count.
- 2026-12-17, on history and names: "when it comes to historical stuff i think less is more"; names of dead empires were "especially jarring (the hold of witness skyfield? wtf!?)". A dead empire gets one plain fact.
- 2026-12-18: Wraithwood and Crystalspire are "slightly high fantasy ... which I don't think necessarily fits the theme that well"; generating place names "could be interesting".
- 2026-12-21: towns keep "their own slow basic emergent economy".
- Rejected earlier (see `CLAUDE.md`): a fixed rival pantheon, classical stats, pure-template and pure-generated prose.

## Levers

- Rivals: `src/data/rival-content.ts`, `src/data/rival-scheme-config.ts`; pressure on places `SANCTITY_DRAIN_PER_TICK_CONTESTED`, `RIVAL_SOURCE_DRAIN_CAPTURE`; the answer `RIVAL_REBUKE_WINDOW_DAYS`, `RIVAL_REBUKE_HOLD_DAYS`; notice from loud cards `HEAVY_HAND_DETECTION_DELTA`, `DETECTION_THRESHOLD_ENCOUNTER`, `STRIKE_SPENDS_NOTICE`.
- Who walks with her: `PLACE_PEOPLE_WALK_WITH_HER`, `WALKS_WITH_SCENES_NEEDED`, `WALKS_WITH_MAX`, `WALKS_WITH_REST_TICKS`, `WALKS_WITH_TEMPLATE_BY_ROLE`. A story that asks for her trade tells what she did in its ending: `COMPANION_ACTS_IN_THE_ENDING`, `WALKS_WITH_DID_LINES`.
- Factions: `src/data/faction-constants.ts`, `src/data/faction-action-constants.ts`.
- Holding by a stance: `CONTROL_STANCES_MAX_PER_ACTOR` (a stance starts at once and from anywhere; presence should gate it later).
- Dealings: `DILEMMA_PAIR_REST_TICKS`, `DILEMMA_MUTUAL_TRUST_SENTIMENT`, `DILEMMA_BETRAYAL_SENTIMENT`; the lines are `DILEMMA_STAKES_PROSE`.
- Names: the tables under `src/data/` named `culture-name-pools.ts` and `culture-phonetic-pools.ts`.

## How it is measured

- **Scorecard:** `world-moves`, `name-leaks`, `atlas-picture`, `tick-cost`.
- `npm run text:plain` ranks files by ornate wording; CI holds the total.
- A tick's cost grows through a run; the large phases are mortal decisions and action progress. Anything that adds actors or per-tick scans must be measured (`npm run check:tick-cost`).

## Open

- Rival gods do little a player can see beyond pressing on places; "a large-scale cosmological battle between gods" is not in the game yet.
- Wants, vows and hunts between mortals rarely surface (see mortals).
- "Horsepolis" beside "Wraithwood": name tone is uneven.
- Nobody has decided how many people the world should hold by the end of an age.
