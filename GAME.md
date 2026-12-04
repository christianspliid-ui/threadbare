# Threadbearer as it is today

Written 2026-12-04 from the code and from one short play session, not from design documents. Keep it to one page. Correct it whenever the game proves it wrong.

## What the player is

A newly woken god, an **Ascendant**, in a generated fantasy world that is already old. The god cannot act directly. It holds **threads** to mortals, starting with one, **the First**, and bends their stories by playing **cards** paid for with **essence** from eight spheres (Mind, Spirit, Force, Matter, Energy, Life, Time, Entropy).

## What a session looks like

1. **Front door** (`/`): title screen, New World.
2. **Opening**: choose an Ascendant, remember who you were, meet the First.
3. **The map**: a hex map of the known world with a clock that runs or pauses. The left rail shows the god's essence and cards. The right rail shows threads and the chronicle.
4. **Scenes** (encounters): the world pauses on a written situation about a mortal. The player plays cards into it or stays silent, sees odds as a word from Doomed to Fated, and fate answers.
5. **Between scenes** the world moves by itself: mortals pursue wants, factions scheme and go to war, towns grow, rivals rise, and a **Doom** clock advances through stages.
6. **A goal**, the Mandate, sets what the god is trying to bring about before the Doom lands.

## What is under the hood

- `src/engine/` (about 530 modules): a tick loop of some sixty phases covering mortal decisions, movement, encounters, factions, armies and battles, economy, prayers, doom, omens and the mandate.
- `src/data/` (about 370 files): authored content. Around 780 scene contracts, 120 undertakings, 12 mandates, 7 dooms, card templates, cultures and names.
- `src/components/`: the interface. `Game/` is the main view, `HexMapV2/` the Three.js map.
- About 1,800 test files. The world is deterministic from a seed.

## What is strong

- The front door looks finished.
- The world arrives with a written past and keeps moving without the player.
- Scene writing is good: short, concrete, with a real dilemma.

## What a new player hits

- No clear first move on the opening map screen.
- More than a dozen invented words before the first choice.
- The map is flat and empty next to the painted art elsewhere.
- A scene can deal nine cards at once, all with the same placeholder picture.
- People outside scenes are thin: a letter for a portrait and a one-line description.
- Some generated place names break the tone.
- It is hard to tell how a run is going, how long it lasts and how it ends.

## What the game should feel like

*To be written with Christian in his own words, ten sentences at most. Until then: a player should feel like a patient, half-seen god whose small nudges turn into stories worth retelling.*

## Not yet verified

Nobody has written down a full run from the front door to an ending under this setup. That is the first task in `NEXT.md`.
