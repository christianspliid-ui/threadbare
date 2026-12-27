---
system: Map, presence and places
read_when: you change the god's presence, the circle, held ground, claimed places, card range or what the map shows
code:
  - src/engine/godsCircle.ts
  - src/engine/heldGround.ts
  - src/engine/anchors.ts
  - src/engine/visibility.ts
  - src/data/anchors-content.ts
  - src/engine/placeCards.ts
  - src/engine/essenceSources.ts
  - src/engine/rivalSourceContestation.ts
  - src/engine/rivalRebuke.ts
  - src/engine/targetActions.ts
  - src/engine/views/map/**
  - src/engine/views/heldPlacesLine.ts
  - src/data/card-reach-content.ts
  - src/data/place-cards-content.ts
  - src/data/held-places-content.ts
  - src/components/HexMapV2/**
---

# Map, presence and places

## What it is for

The god's own loop, between stories. Christian, 2026-12-17: "the gods movement around the board allows them to perceive and influence within their sphere of influence, i.e. using their actions and so on, building up influence, power, changing whats on the board, taking over things, destroying things". He also said: "that loop is not built yet, and the progression in the loop is not well designed yet."

The working shape (proposed, not confirmed by him): Go, Perceive, Act, Hold, Grow. It is also the map as an atlas: "having the world as a central character".

## How it connects

- **Presence.** The god stands with the First until her first story closes or `LESSON_MOVE_IDLE_TICKS` pass (the Move lesson, screens-and-text; `PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE`); then it moves its own marker freely, and moving costs time only. Arriving lifts the fog around it.
- **Card range.** A card on land, a place or a person lands on the hex the god stands on, unless the card carries a longer range. A thread reaches its own mortal or place from anywhere.
- **Anchors.** A claimed place, the seat, a place on a thread and a bound mortal each lift the fog around themselves, and a card with the default range also lands there without the god walking (a flowering place: one hex around it too). Cards with a range of their own, the claim, tend and defend cards among them, are still measured from the presence. A contested place sees but gives no casting; a desecrated one gives neither.
- **Circle of influence.** Around the presence. A priced card played for a held mortal inside it moves the odds further (scenes-and-cards). Its size has a ceiling set by the god's rung (age-and-winning) and is filled by places held. So where the god stands before a story is the chapter's decision.
- **Held ground.** A place the god controls, or that a mortal on its thread owns or keeps, plus the hexes beside it. A held mortal's story step there is easier.
- **Claimed places.** The place cards arrive by lesson: claim, tend, defend, seek. A claimed settlement or shrine pays essence every day, more once tended into flower; each further place costs more upkeep (economy). Essence spent tending and defending fills Remembrance (age and winning). The first claim of a place gives one card that fits it (the deck). Places count toward Dominion, a way to win.
- **Rival gods** contest and then desecrate claimed places; one card answers them. Undefended places stop paying.
- **Towns run themselves**: they build and trade by their own slow economy. The god pushes them with cards, never places a building.
- **Mortals on the map**: each held mortal is ringed and named with her road ahead; the roads panel shows whether a road ends inside the circle or on held ground.

## Decided

- 2026-12-02: "lets go with dark" for the map's look (the dusk ground).
- 2026-12-11: the god's presence should give "the ability to play cards on hexes you are in"; the always-open roads panel: "lets go with it as is".
- 2026-12-12: "default should be the hex the god stands on, but some cards and some abilities should allow for extension of range in some cases. like dnd spells the answer depends on the 'spell'".
- 2026-12-17: "exploring just costs time and opportunity cost."
- 2026-12-18, decision card on what makes the circle grow: "Both". Each season sets a ceiling and held places fill it, so a god who holds nothing stays small.
- 2026-12-21: asked for "the whole essence economy, building map control and building and control locations"; on building, towns keep their own economy and the god manipulates it or makes holy sites (see economy).
- 2026-12-22: "the god can invest in certain nodes in the graph (consecreated places, threaded agents and artifacts) that could potentially give line of sight and allow for the casting of god powers in that area."
- 2026-12-17, decision card: one real decision per chapter; "A full strategy layer" was rejected for now.

## Levers

- Circle: `GODS_CIRCLE_RADIUS_BY_RUNG`, `GODS_CIRCLE_PLACES_FOR_RADIUS`, `CIRCLE_HAND_SCALE`, `PRESENCE_STARTS_BESIDE_FIRST` (`src/engine/godsCircle.ts`).
- Held ground: `HELD_GROUND_REACH`, `HELD_GROUND_EASE` (`src/engine/heldGround.ts`).
- Range per card: `src/data/card-reach-content.ts`; `PRESENCE_REACH_HEXES`.
- Places: the `SOURCE_` and `SANCTITY_` constants in `src/data/essence-sources.ts`; `PLACE_GIVES_CARD`.
- Anchors: `ANCHORS_ENABLED`, the `ANCHOR_SIGHT_` and `ANCHOR_REACH_` constants (`src/data/anchors-content.ts`).
- Dominion: `WIN_DOMINION_TARGET`.

## How it is measured

- `npm run tune:reading -- --play --economy --claim 4 --defend` prints places held, the circle's size over time and steps on held ground.
- `npm run model:economy` gives what each further place nets a day.
- **Scorecard:** `atlas-picture` (pictures of the map at three zoom levels, shown to Christian), `win-paths`.
- Look at the map by screenshot, never by DOM (see the hexmap skill).

## Open

- No cost to absence: nothing is lost when the god is far from a held mortal's story.
- Rungs come by the clock, not by what is held.
- Abilities that extend a card's range do not exist; the range mark is on the rail, not the card face.
- Asked and unanswered: is one and a half times enough for the circle. Anchor sight has one figure only (`sight` in `tune:reading`: the share of the map visible and seen). May a contested place be defended from afar? Today it needs a visit (the builder's call).
- The play:run test player never claims a place, so a played run does not show this loop.
