---
system: Scenes and cards
read_when: you change a scene step, the hand, a card, the odds or the aftermath
code:
  - src/engine/encounters/**
  - src/engine/godsHandWeight.ts
  - src/engine/cardDeck.ts
  - src/engine/unifiedActionResolution.ts
  - src/engine/encounterFilterPipeline.ts
  - src/engine/encounterSeeding.ts
  - src/engine/reputationFit.ts
  - src/engine/nameScenes.ts
  - src/data/encounters/name-sequels.ts
  - src/engine/views/stage/**
  - src/data/nudge-constants.ts
  - src/data/nudge-card-library.ts
  - src/data/card-answer-content.ts
  - src/data/moment-card-answers.ts
  - src/data/encounter-experience-constants.ts
  - src/data/encounters/**
---

# Scenes and cards

## What it is for

The core decision of the game. A held mortal reaches a moment; the player reads the odds, chooses which cards to pay for or stays silent; fate rolls; the aftermath pays out, good or bad. Christian, 2026-12-18: "everything is open to change as this choice is the core decision in the loop."

## How it connects

- **Odds** come from the mortal (the step's Reach tests her capability), the place (held ground eases it), the god's position (in the circle a priced card counts more) and the cards. A held mortal's story is made harder before cards, so a card saves it, but she passes by a story with a step she would win less than `HELD_STORY_WORST_STEP_FLOOR` of the time before cards. Any of these changes how many mortals a game loses.
- **Checkable:** a roll's needle has its numbers in the hover; at the ceiling a paid odds-only card is greyed (`oddsCardAtCeiling`; not one that leans, reveals or grants).
- **Cards cost essence.** Price follows strength, lower in the god's own spheres. A step takes two priced cards (`stepPlayLimitFor`): which two is the choice. Side prices and gifts land that step (`CARDS_PAY_ON_THEIR_STEP`).
- **The hand** is at most five picture cards, one per job, its stake on its face, dealt from the god's deck plus the scene's own cards plus two for the kind of moment. One is always a trade (`HAND_ALWAYS_HOLDS_A_TRADE`): wear, notice, Doom or all or nothing, deck or not.
- **The deck grows**: seven cards from the god's spheres and hunger; a won story offers three, keep one; a claimed place gives one.
- **Outcomes feed everything else**: a loss wears the mortal (mortals), feeds the Doom (age-and-winning), and should leave a mark or plant a sequel; a win with the god's hand in it counts toward Legend; an ending can plant a return that must come back inside the age (loops).
- **A scene fits its mortal.** A scene written for a reputation or a trade is only drawn for a mortal who has it (`src/engine/reputationFit.ts`), so earning a name opens scenes. Won stories earn a name (one or two are enough); "the Renowned" comes from strength and needs a well-known deed beside it. The name then brings its scene (`src/engine/nameScenes.ts`), one at a time and never the same scene for two mortals. Eight of them come back as a scene of their own that opens on what the player chose (`src/data/encounters/name-sequels.ts`). A family sequel only claims the earlier choice when its seed allows it (`labelFitsFamily`).
- **The clock stops** for a step; the answer comes after the world has turned a little.

## Decided

- 2026-12-06, decision card: when the final step fails, "The mortal loses". Not a costly win.
- 2026-12-06: the aftermath is "a dopamine payoff ... either good or bad"; "Aim" and "Risk" lines "are really helpful".
- 2026-12-11: essence cost is a number in the card's top right corner ("use the magic the gathering standard"); card text must not restate the title.
- 2026-12-11, decision card: odds are a "Chance wedge", everywhere; the odds word lives in the hover.
- 2026-12-11, decision card: fate's answer is animated as a "Needle on the wedge".
- 2026-12-16: stories harder so a careful player loses about one mortal in four (see mortals).
- 2026-12-18: hands must be distinct choices: "the encounter choice design can deliver many choices like here, but they all need to be distinct." Then: "a tighter 4-5 choices and a much clearer less text driven (maybe a basic image) and icons a la slay the spire".
- 2026-12-18, decision card: "Small deck, win a card per story". Rejected: played cards spent until the season turns; keeping every card from the start.
- 2026-12-18: card names follow Magic and Arkham Horror grammar, and name the god's hand, never the mortal's choice (rules in the prose-content skill).

## Levers

- Difficulty and card weight: `HELD_STORY_DIFFICULTY_RISE`, `HELD_STORY_RISE_BY_SEASON` (stories harden from spring to winter), `CARD_ODDS_SCALE`, `FREE_CARDS_COUNT_DOUBLE` (`src/engine/godsHandWeight.ts`); `HELD_STORY_WORST_STEP_FLOOR` (`src/data/loop-shape.ts`, read in `src/engine/heldStoryFloor.ts`).
- Hand: `STEP_PLAY_LIMIT`, `SCENE_HAND_MAX`, `DEAL_ONE_CARD_PER_JOB`, `AUTHORED_ONE_ODDS_CARD`, `DEAL_MOMENT_CARDS_MAX`, `ODDS_CARD_AT_CEILING_NOT_SOLD`; jobs in `src/engine/encounters/cardJob.ts`.
- Price: `NUDGE_ESSENCE_COST_SCALE`, `SPHERE_DISCOUNT`.
- Deck: `SMALL_STARTER_DECK`, `CARD_OFFER_SIZE`, `CARD_OFFER_MIN_TICKS_APART`.
- Loss: `FINAL_STEP_FAILURE_LOSES`.
- Fit: `REPUTATION_FIT_ENABLED`, `RENOWNED_SCENE_NAME_LEVEL`, `NAME_SCENE_MIN_TICKS_APART` (`src/data/name-scene-content.ts`), and the names' price `REPUTATION_LEVEL_1_THRESHOLD`.

## How it is measured

- `npm run tune:reading -- --play --steps` prints each held step: hand, chance bare and with cards, roll, outcome.
- `npm run census:hands` counts hands that repeat a job; `npm run census:losses` and `npm run census:promises` count losses that leave nothing and endings that promise a sequel and plant none.
- **Scorecard:** `cards-turn`, `cards-cast`, `mandate-hands-off`, `loss-leaves-something`, `promise-kept`, `sequel-returns`, `story-repeats`.
- Readings on 2026-12-22: a step rolls about 0.4 bare and 0.65 played; cards turn about three rolls in ten.

## Open

- A trap: `cardJob` calls a card that leans an answer or needs a trait "odds" too; those are real choices and must never be thinned from a hand.
- The free card is always played, so it is a click. Apply itself?
- Is a step that opens Doomed and that paid cards fix a fair warning? Christian's call, asked 2026-12-16.
- No screen tells the player that stories harden by season.
- Cards from mortals and rivals are not built. No screen shows the whole deck.
- 98 loss paths borrow the win's ending and 71 are empty; outcome prose does not change with the card played.
