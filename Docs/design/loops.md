---
system: Loops and pacing
read_when: you change how often something happens, how long it lasts, or what stops the clock
code:
  - src/data/loop-shape.ts
  - src/data/world-clock-content.ts
  - src/engine/views/worldClock.ts
  - src/components/Game/hooks/useWorldStops.ts
  - scripts/loop-model.ts
  - src/data/game-config.ts
  - src/data/attention-constants.ts
  - src/engine/attentionCadence.ts
  - src/engine/pacingGovernor.ts
  - src/engine/ageSeason.ts
  - src/engine/journeyEngine.ts
  - src/types/encounterVisibility.ts
  - src/data/opening-reveal-table.ts
---

# Loops and pacing

## What it is for

Every repeating thing in the game should turn a known number of times inside the thing that contains it. Christian, 2026-12-22: "align all the loops in the game within the full game loop of one playthrough ... the big loop, then another loop that maybe can run 3 times within the larger loop, and other loops that can run within those."

The frame is four nested loops: **step** inside **chapter** inside **season** inside **age** (the table is in the index). A new system must say which of the four it hangs on and how many times it turns there. A loop that turns once an age is an event; one that needs two ages does not exist for the player.

## How it connects

- **The clock.** Time runs only while nothing needs the player. It stops for a scene, an offer or gift that comes to wait, a held mortal idle for a third of a day, a rival's harm to a held place, a new map move and the god's arrival, and says why. A quiet stretch runs faster; fresh news slows it (builder's reading). A tick is two world hours, twelve make a day, an age is about thirty days.
- **The Doom is the age's length.** Failures feed it, so its clock is set longer than the year. Anything that makes mortals fail more often shortens the game. See age-and-winning.
- **Seasons are read off the Doom**, and the First's journey stages share the same marks (Call, Trials, Crisis, Ordeal, Return). Rungs, binding offers and the First's own chapters are timed to land inside those stages.
- **Chapters are the god's attention.** One story is open at a time (`watchedStory.ts`; the next waits for the last ending), at one pace shared by the mortals held: more mortals, each story less often.
- **Returns must come back inside the age.** A sequel, an enemy coming back or a planted threat may wait one season at most (`RETURN_DELAY_MAX_TICKS`). A named sequel written to come soon (`HELD_SEQUEL_MAX_AUTHORED_TICKS`) and promised to a held mortal waits no longer than her story breath, so it is her next chapter (`HELD_SEQUEL_NEXT_CHAPTER`, `heldSequelDelayTicks`); the First's own thread, appointments, family threats and long returns keep their written days.
- **Each chapter ends with one decision on the map** (bind, lean a road, take a card, move, claim). The map marks the moves open after every chapter; the clock is held for one only when it is new or matters, at most `GOD_MOVE_ASKS_PER_SEASON` a season, because players say Play pauses too often. See map-and-places and economy.
- **The first map is quiet**: panels arrive one per story, and the god's own controls arrive as lessons (move, claim, tend, defend, seek), each when the one before is done, and the free pick of a second mortal after two of her stories (screens-and-text).

## Decided

- 2026-12-09: scenes all the time, one story at a time (see principles).
- 2026-12-11, decision card: "One year is one age". The god's seasons and the world's calendar are one calendar, following the First's journey.
- 2026-12-11: game size is the First's full arc and the god's four seasons, within four casual human hours.
- 2026-12-17, decision card: "One real decision per chapter" for the map time between two stories. Rejected: "Only a breath" and "A full strategy layer".
- 2026-12-17: the larger map game comes later by scale: "at some point we should be able to scale the game map size up with maybe the amount of AI opponents and civilizations in play". Loops must hold at any map size.
- 2026-12-28: "we only want the time to go when nothing is happening ... skip through those idle turns, but we don't want the game to skip through important things"; pause "anytime a primary character is idling"; and it must be "very easy to see that time is going".
- 2026-12-22: loops are aligned by a model, then tweaked: "You are allowed to add more content, tweak variables, change game systems."

## Levers

- Age length: `DEFAULT_DOOM_TICKS`, `TICKS_PER_DAY` (`src/data/game-config.ts`, `src/data/attention-constants.ts`).
- Seasons and journey stages: `JOURNEY_CALL_PHASE_END`, `JOURNEY_TRIALS_PHASE_END`, `JOURNEY_CRISIS_PHASE_END`, `JOURNEY_ORDEAL_PHASE_END`.
- Stops, quiet skip: `IDLE_STOP_TICKS`, `IDLE_STOPS_APART_TICKS`, `OFFER_STOPS_APART_TICKS`, `QUIET_SKIP_AFTER_TICKS`, `QUIET_SKIP_FACTOR`, a switch each, `GIFT_STOPS_ENABLED`.
- The chapter clock: `ONE_CHAPTER_CLOCK`, `CHAPTER_SPACING_TICKS`, `STORY_BREATH_MIN_TICKS`, `STORY_BREATH_MAX_TICKS`, `WATCHED_STORY_RESULT_HOLD_TICKS` (`src/data/loop-shape.ts`).
- The First's own chapters: `THREAD_ANSWER_DELAY_TICKS`, `THREAD_CLOSE_DELAY_TICKS`, `THREAD_AFTER_DELAY_TICKS`.
- Binding offers: `COMPANION_FIRST_OFFER_MIN_BOND_TICKS`, `COMPANION_OFFER_GAP_TICKS`, `BINDING_OFFERS_END_AT_DOOM`.
- Card offers after a won story: `CARD_OFFER_MIN_TICKS_APART`.
- Rungs: `PROGRESSION_RUNG_MARKS`. Panel arrivals: `OPENING_REVEAL_CHAPTERS_PER_ARRIVAL`.

## How it is measured

- `npm run model:loops` lists every loop: what it turns inside, how often in an age, the band it should sit in, and whether it fits. A new loop gets a row there. `loopShape.test.ts` fails when a loop a constant sets leaves its band.
- `npm run tune:reading -- --seeds 42,99,7 --bound 0 --offers 2 --play --economy` plays whole ages with a test player; the last line's `pace` gives steps by season, season ends, rung ticks. About three minutes a game.
- `npm run model:economy` holds the standard game day by day; `oneYearAge.test.ts` and `economyModel.test.ts` fail when the year no longer fits.
- **Scorecard:** `journey-complete`, `cycle-hours`, `longest-wait`, `first-scene`, `world-moves`.

## Open

- The interface's last panels arrive in winter or not at all.
- Spring is thin where the First must walk far (3 to 7 chapters in three worlds).
- A return planted after about day 16 still lands after the First's Return.
- Human minutes per stop are a guess until Christian is timed.
- Nobody has played the one-year age by hand.
