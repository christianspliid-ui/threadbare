# Game design reference

What each system of the game is for, how it connects to the others, what Christian has decided about it, and which numbers and checks belong to it. One short page per system. Read the page for the system you touch, not all of them.

The code says what the game does. These pages say what the code cannot: why, what feeds what, what was decided and by whom, what was tried and dropped. A page never repeats a value; it names the constant and the file.

## The game in one frame

A playthrough is one **age**: one game year, four seasons, the First's whole journey. Inside it turn four nested loops, and every system hangs on one of them:

| Loop | One turn | About how many |
|---|---|---|
| Step | a held mortal reaches a moment, you play cards or stay silent, fate answers | 2 a chapter, 55 an age |
| Chapter | one story of one held mortal, then one decision on the map | 7 a season, 28 an age |
| Season | the god climbs a rung, the First passes a stage of her journey | 4 an age |
| Age | the Doom against the Mandate; echoes go to the next world | 1 |

The core sentence (working definition, 2026-12-17): "A mortal you hold reaches a moment she cannot carry alone, you decide how much of your limited power to spend on her, fate answers, and she comes out changed."

## Pages

| Page | Read it when you touch |
|---|---|
| [principles.md](principles.md) | anything. What never changes, and how design questions are settled here. |
| [loops.md](loops.md) | pacing: how often anything happens, how long anything lasts, what stops the clock |
| [scenes-and-cards.md](scenes-and-cards.md) | a scene step, the hand, a card, odds, the aftermath |
| [mortals.md](mortals.md) | the First, binding, a mortal's arc, wear and endings, wants and hunts |
| [economy.md](economy.md) | essence: income, pools, prices, upkeep, anything that pays or costs |
| [map-and-places.md](map-and-places.md) | the god's presence, the circle, held ground, claimed places, card range |
| [age-and-winning.md](age-and-winning.md) | the Doom, the Mandate, ways to win, rungs, seasons, the ending |
| [world-and-rivals.md](world-and-rivals.md) | factions, towns, rival gods, the world as an atlas |
| [screens-and-text.md](screens-and-text.md) | anything a player sees or reads |

## How to use it

- `npm run design:for` lists the pages that cover your change (it reads the files you changed).
- Before you build a change to how the game plays, and again before you open the pull request, ask the **game-designer** agent (`.claude/agents/game-designer.md`). It reads these pages and the models so you do not have to carry them, and answers: what this connects to, what it contradicts, what to rerun.
- `npm run model:loops` is the table of every loop and whether it fits; `npm run model:economy` is the essence side of the same standard game. `npm run design:moved` shows what your change moved in both, against the commit you branched from.
- A balance or pacing number is settled by a model or a simulation, never by asking Christian whether it sounds right (his rule, 2026-12-22; see principles).

## Keeping it true

- When a build changes a rule, a connection or a lever, change the page in the same pull request. When Christian decides something about a system, his words and the date go under **Decided** on its page.
- A page has six sections: What it is for, How it connects, Decided, Levers, How it is measured, Open. Delete from Open what is done; git keeps it.
- `npm run check:design` (in CI) fails when a page grows too long or names a file, constant, command or scorecard row that does not exist.
- What is being worked on, in order, is [`NEXT.md`](../../NEXT.md). What the game is like to play today is [`GAME.md`](../../GAME.md). The one name for each concept is the word list, `Docs/ubiquitous-language/README.md`: search it for a term, do not load it whole.
