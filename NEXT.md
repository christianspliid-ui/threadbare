# What is next

At most ten goals, in order, each written as something a player would notice. Christian's feedback reorders this list. Remove a goal when a played build shows it is met.

## Before the first build

Play one full run from the front door to an ending. Write what happened into `GAME.md` and re-order the list below from what you found.

## Goals

1. **A new player knows their first move within a minute.** Today the opening map shows eight pools, four tabs, zero cards and a paused clock.
2. **The first screen uses few invented words.** The rest arrive when they first matter.
3. **A scene offers a small, readable hand.** No wall of nine cards sharing one placeholder picture, and no tutorial text mixed into the story.
4. **The map belongs to the same painted world as the rest of the game.** In flight: the dark map (pull request 2894), then the river redraw.
5. **The player can tell how the run is going and how it ends.** Doom, Mandate and the length of a run read clearly.
6. **People met outside scenes feel like someone.** A face and a line worth reading.
7. **Generated names keep the tone.** No "Horsepolis" beside "Wraithwood".
8. **Mortals visibly chase what they want.** In flight: wants that take aim (pull request 2901). Three want endings are in. The remaining wants builds (four more on aim, three more on endings) wait until play shows the first ones are felt.

## Housekeeping (not player-facing, do when cheap)

- Trim `package.json` further; many census and measure commands are unused.
- Remove `.github/workflows/linear-autoclose.yml` once the pull requests still carrying ticket numbers have merged.
- The required check named "Docs gates" is now an empty job in `ci.yml`. Drop it from the branch ruleset, then delete the job.
- Refresh the ten kept skills on first use; they still point at archived pages.
- Reference pages under `public/` (interface map, design wiki) are frozen copies.
