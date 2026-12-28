---
system: The age, the Doom and winning
read_when: you change the Doom, the Mandate, a way to win, rungs, seasons or the ending
code:
  - src/engine/doom*.ts
  - src/engine/phaseDoom.ts
  - src/engine/mandate*.ts
  - src/engine/phaseMandate.ts
  - src/engine/winPaths.ts
  - src/engine/raceForecast.ts
  - src/engine/ageCloses.ts
  - src/engine/ageSeason.ts
  - src/engine/godProgression.ts
  - src/engine/honours.ts
  - src/engine/echo.ts
  - src/data/god-progression-content.ts
  - src/data/win-path-content.ts
  - src/data/honours-content.ts
  - src/data/game-config.ts
---

# The age, the Doom and winning

## What it is for

The frame that makes one playthrough a whole story with pressure. Two clocks race: the **Doom** fills and ends the age; the **Mandate** is fulfilled first, or not. Christian, 2026-12-09: "mandate should be a great, flexible set of win conditions to make the game interesting and allow for varied ways of playing."

The god's own growth is the age's second arc: four rungs through four seasons, small in spring and at its peak in autumn.

## How it connects

- **The Doom is the calendar.** Seasons and the First's journey stages are marks on the Doom's progress (loops). Lost stories feed it, so everything that changes how often mortals fail changes the game's length. A card with a Doom price buys power with time.
- **Four ways to win**, all open the whole game, first one filled wins:
  - Remembrance: the god tends and defends its places; cards in held stories add a little; claiming adds nothing;
  - Legend: stories won by held mortals with the god's hand in them (scenes-and-cards, mortals);
  - Dominion: places held (map-and-places);
  - Apotheosis: a mortal becomes the god's aspect (mortals, thread tier).
  Each way is fed by a different system, so a retune anywhere moves which ways are reachable. A way nobody can reach in a standard game, or one always won by midsummer, is a fault.
- **Every move of a way is named** (`winPathGains`): one notice with the count and the cause ("Legend 3/15. Kael won The Page's Errand."), and a held mortal's won story says in its aftermath whether it counted. The rail shows a mark and a count per way, never one blended percent.
- **Omens are a pace check on the way the god leads.** At Doom 40, 60, 80 and 100% an omen is held when the fullest way is at least that full, or the Remembrance pool is. Held with room softens the Doom's next blow; missed, it lands harder (an omen's weight is unproven in the models).
- **The forecast** reads each way that fills by degrees at its own pace and speaks of the one that lands first; its advice names the act for that way.
- **A won age does not stop**: it runs on to the First's Return and through a short winter, because a game is her whole arc.
- **Rungs** open by attunement marks. A rung raises the ceiling of the circle of influence and opens stronger cards (the card ladder).
- **Days left** is the number beside the Doom bar (`doomDaysLeft`): the clock that is left at the present pace, counted to where a won age closes. It starts on the long side and falls as lost stories feed the clock.
- **The ending** names the doom, how the First ended, what the world will remember, and any honour earned. Honours and echoes carry to the next world; nothing else does.

## Decided

- 2026-12-09: the Mandate is several ways to win, not one fixed goal.
- 2026-12-10: losing the Mandate by a hair as the Doom lands "is a fine ending, and should probably get an achievement". Do not tune near misses away.
- 2026-12-11, decision card: "One year is one age".
- 2026-12-11: the god's cycle is spring to winter, "getting ready for the next cycle, the next incarnation"; a game fits four casual hours.
- 2026-12-18, decision card: the circle grows by "Both" rung and places held.
- 2026-12-22: the one-year age (a shorter Doom clock, rungs on about days 3, 6, 11 and 16, a short winter after a won Return) was merged on his go-ahead.
- 2026-12-28, decision card: Remembrance rewards "Tending a few holy places deeply".
- Not confirmed by Christian: the four ways and their targets are the builder's reading.
- Not confirmed by Christian (2026-12-27): omens judged on the leading way, not sphere growth alone (a god ahead on stories was told each omen was missed).

## Levers

- Age length and stages: `DEFAULT_DOOM_TICKS`, `DOOM_MIN_RUN_TICKS_AFTER_BOND`, the `JOURNEY_` phase ends (`src/data/game-config.ts`); a Doom-priced card `DOOM_CARD_RATE_STEP`.
- Winning: `MANDATE_ONE_POOL_ENABLED`, `MANDATE_POOL_TARGET_POINTS`, `MANDATE_POOL_SECONDARY_FLOOR_SHARE`, `MANDATE_CAST_POINTS_PER_ESSENCE`, `MANDATE_DEED_POINTS_PER_ESSENCE`, `MANDATE_CLAIM_CAST_POINTS_PER_ESSENCE`, `MANDATE_CAST_POINTS_CAP_PER_PLACE` (`game-config.ts`), `WIN_LEGEND_TARGET`, `WIN_DOMINION_TARGET`, `WIN_APOTHEOSIS_TARGET`, `LEGEND_NEEDS_THE_GODS_HAND`, `LEGEND_KEEPS_ENDED_STORIES` (`src/engine/winPaths.ts`).
- Reading: `OMENS_JUDGE_THE_LEADING_WAY`, `OMEN_LEADING_WAY_MARGIN` (`phaseMandate.ts`), `RACE_READS_EVERY_WAY` (`raceForecast.ts`), `WIN_PATH_GAINS_ENABLED`, `WIN_PATH_GAINS_KEPT`, `APOTHEOSIS_THREAD_TIER` (`winPaths.ts`), `WIN_PATH_GAINS_SHOWN_PER_WAY` (`godSheet.ts`), `LEGEND_AFTERMATH_ROW` (`unifiedActionResolution.ts`).
- Closing: `MANDATE_WAITS_FOR_THE_FIRSTS_RETURN`, `WON_AGE_WINTER_ENDS_AT_DOOM` (`src/engine/ageCloses.ts`).
- Rungs: `PROGRESSION_RUNG_MARKS` (`src/data/god-progression-content.ts`); a card's place on the ladder is data on the card.

## How it is measured

- `npm run tune:reading -- --play --economy` prints `pace`: season ends, rung ticks, how much failures fed the Doom, and each way to win over time. `oneYearAge.test.ts` holds the pacing inside the year.
- `npm run census:win-paths` and the dashboards' ways-to-win reading.
- **Scorecard:** `journey-complete`, `cycle-hours`, `win-paths`, `mandate-hands-off`.
- Failures feed the Doom about 0.28 Doom ticks per tick played, whatever the clock length, so the Doom is full at its clock divided by 1.28.

## Open

- Whether all four ways are seen in played games is not yet read (`win-paths`).
- Remembrance is not in the loop model. Three seeds: tending five places fills it tick 288 to 330; cards alone end at 27 to 36%, the standard god at 82 to 91%. Christian has not confirmed it.
- The way called Dominion shares its name with the map lens.
- Rungs arrive by the clock in every world; they should be earned by what the god holds.
- The ending does not yet retell the player's own choices (NEXT.md goal 10).
