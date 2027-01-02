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
  - src/engine/views/godMoves.ts
  - src/data/god-moves-content.ts
  - src/data/card-reach-content.ts
  - src/data/place-cards-content.ts
  - src/data/held-places-content.ts
  - src/components/HexMapV2/**
---

# Map, presence and places

## What it is for

The god's own loop, between stories. Christian, 2026-12-17: "the gods movement around the board allows them to perceive and influence within their sphere of influence, i.e. using their actions and so on, building up influence, power, changing whats on the board, taking over things, destroying things".

The working shape (proposed, not confirmed by him): Go, Perceive, Act, Hold, Grow.

## How it connects

- **Presence.** The god stands with one held mortal and goes where she goes (`stands_with`; the First from the bond) until the player walks elsewhere; the rail's ◎ row changes whom. Walking costs time only. Arriving lifts the fog.
- **Card range.** A card lands on the hex the god stands on unless it carries a longer range. A thread reaches its mortal or place from anywhere.
- **Anchors.** A claimed place, the seat, a place on a thread, a bound mortal and an item the god has imbued (on whoever carries it, the newest few) each lift the fog around themselves, and a default-range card also lands there. A contested place sees but gives no casting; a desecrated one neither.
- **Earned reach.** The place cards (claim, tend, defend) land inside the circle. A deep thread carries them to its mortal's hex; by rung, defend reaches any held place under attack, then claims spread from quiet held places. Walking still pays: a claim on the god's own hex starts one tending on, and a desecrated place needs a visit or a deep thread.
- **Circle of influence.** Around the presence, which only the player walks. A priced card played for a held mortal inside it moves the odds further (scenes-and-cards). Its size has a ceiling set by the god's rung (age-and-winning) and is filled by places held.
- **Held ground.** A place the god controls, or that a mortal on its thread owns or keeps, plus the hexes beside it. A held mortal's story step there is easier, and a step it turned names the place.
- **Claimed places.** The place cards arrive by lesson: claim, tend, defend, seek. A claimed settlement or shrine pays essence every day, more once tended into flower; each further place costs more upkeep (economy). The first claim of a place gives one card that fits it (the deck). Places count toward Dominion, a way to win.
- **Rival gods** contest, then desecrate claimed places; one card answers. Undefended places stop paying.
- **Towns run themselves**. The god pushes them with cards, never places a building.
- **Moves.** The map marks what the god can do now, at most `GOD_MOVES_SHOWN`: defend, claim where her road ends, walk to her story, claim (or walk to a known place nearby), tend. A closed chapter holds the clock for the best move that is new or matters, never beside a lesson, at most `GOD_MOVE_ASKS_PER_SEASON` a season, a rival aside (loops).
- **Mortals on the map**: each held mortal is ringed and named with her road ahead.

## Decided

- 2026-12-02: "lets go with dark" for the map's look.
- 2026-12-11: the god's presence should give "the ability to play cards on hexes you are in"; the always-open roads panel: "lets go with it as is".
- 2026-12-12: "default should be the hex the god stands on, but some cards and some abilities should allow for extension of range in some cases. like dnd spells the answer depends on the 'spell'".
- 2026-12-17: "exploring just costs time and opportunity cost."
- 2026-12-18, decision card on what makes the circle grow: "Both". Each season sets a ceiling and held places fill it, so a god who holds nothing stays small.
- 2026-12-22: "the god can invest in certain nodes in the graph (consecreated places, threaded agents and artifacts) that could potentially give line of sight and allow for the casting of god powers in that area."
- 2027-01-02: defending from afar: "yes if you have the right powers/cards"; claiming from what you hold: "yes if you have the right powers/cards/through agents and threads"; investing in an artifact: "yes".
- 2026-12-17, decision card: one real decision per chapter; "A full strategy layer" was rejected for now.
- 2026-12-27: "Y" to fixing what agent players said ("I never did anything on the map except wait").

## Levers

- Circle: `GODS_CIRCLE_RADIUS_BY_RUNG`, `GODS_CIRCLE_PLACES_FOR_RADIUS`, `CIRCLE_HAND_SCALE_BY_RUNG`, `GOD_STANDS_WITH_A_MORTAL` (`src/engine/godsCircle.ts`).
- Ground: `HELD_GROUND_REACH`, `HELD_GROUND_EASE`, `GROUND_SAYS_WHEN_IT_HELD` (`src/engine/heldGround.ts`).
- Range: `src/data/card-reach-content.ts`; `PRESENCE_REACH_HEXES`.
- Places: the `SOURCE_` and `SANCTITY_` constants in `src/data/essence-sources.ts`; `PLACE_GIVES_CARD`.
- Anchors: `ANCHORS_ENABLED`, `EARNED_REACH_ENABLED`, the `ANCHOR_`, `REACH_` and `CLAIM_IN_PERSON_` constants (`src/data/anchors-content.ts`).
- Dominion: `WIN_DOMINION_TARGET`, `DOMINION_COUNTS_A_LOCATION_ONCE`.
- Moves (`src/data/god-moves-content.ts`): `GOD_MOVES_SHOWN`, `GOD_MOVE_ASKS_PER_SEASON`, `GOD_MOVE_SCORE`, `GOD_MOVE_CLAIM_NAMES_THE_STORY`, `GOD_MOVE_PAYING_PLACES` (from the economy model).

## How it is measured

- `npm run tune:reading -- --play --economy --claim 4 --defend` prints places held, the circle's size and held-ground steps; `--range` makes the bot obey card range.
- `npm run model:economy` gives each further place's net a day.
- Moves: `__DEBUG.getGodMoves()`; the trace `map.god_move_ask`; `npm run play:run` takes one a chapter.
- **Scorecard:** `atlas-picture` (pictures of the map at three zoom levels, shown to Christian), `win-paths`.

## Open

- Rungs come by the clock. The range mark is on the rail, not the card face.
- Unanswered: is 1.5 enough.
- Moves: a walk's worth is in no model, so they rank by rule. Unmarked: town cards, a lean, a binding. The claim card still lands on the seat.
