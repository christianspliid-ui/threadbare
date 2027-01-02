---
system: Essence economy
read_when: you change anything that pays or costs essence
code:
  - src/engine/essence*.ts
  - src/engine/phaseEssenceSources.ts
  - src/data/essence-sources.ts
  - src/data/dominion-content.ts
  - src/data/influence-content.ts
  - src/data/nudge-constants.ts
  - src/data/road-companion-constants.ts
  - scripts/economy-model.ts
---

# Essence economy

## What it is for

Essence is the god's one resource. Its three jobs (working definition, 2026-12-17): **constraint**, it cannot cover every moment, so each scene is a choice; **progression**, what a scene pays changes the next; **opportunity**, spare power becomes a mortal, a lean, a place, a way to win.

Christian, 2026-12-21: the god should be "taking control of and building up economy, power and resources on the board to support your agents". The board economy serves the stories; it is not a second game.

## How it connects

Income, per tick, into twelve sphere pools:

- the clock (a base and the god's seat),
- each thread, by its tier (mortals),
- each claimed place, less its upkeep, less again for each further place (map-and-places). Rival gods contest and desecrate places, which stops their pay.

Spending:

- cards in scenes, by far the largest (scenes-and-cards),
- the map: claiming, tending and defending places; leaning a mortal's road (refunded if lifted within a day, before it is answered),
- binding a mortal, dearer for each already held.

What follows from that:

- **The squeeze.** A standard game's whole income buys about half of the cards its hands offer. Two priced cards a step is the most the economy carries, and since 2026-12-29 the most a step takes (`STEP_PLAY_LIMIT`). Change income or prices and you change how often cards are played, so how many stories are lost, so how many mortals die and how fast the Doom fills.
- **Pool cap** rises with threads held. Pools that sit full mean essence has no second place to go; pools near empty all game mean the map decision cannot be afforded.
- **More mortals** raise income and pool cap, while the shared chapter clock keeps what hands ask about flat. Breadth against depth must stay a real trade; today only the binding price and thinner arcs push back.
- **Card price** is lower in the god's own spheres; an unsphered card pays from the fullest pool. A binding pays from the fullest pool outside the god's own spheres (`BIND_PAYS_FROM_FULLEST_POOL`), so it does not starve story cards. A lean pays in its reach's sphere, and from another pool in the binding's order when that one is short (`LEAN_PAYS_FROM_ANY_POOL_WHEN_SHORT`, surcharge `LEAN_OFF_POOL_SURCHARGE` 0).

## Decided

- 2026-12-17: "i think exploring just costs time and opportunity cost." Moving the god's presence never costs essence.
- 2026-12-17, decision card: "One real decision per chapter", so essence has a second place to be spent between stories.
- 2026-12-21, on building: "towns have their own slow basic emergent economy and that the gods can either manipulate those and or create/consecreate/manipulate those or specific magic/holy sites". The god never places buildings; cards push a town's economy or make and work holy sites.
- 2026-12-22: economy numbers come from a model of a "cookie cutter progression, middle of the road ... not a rush, not a super boom strategy". "Without that, we don't really understand the economy."
- 2026-12-09: every creation sphere's signature cards are held by every god at full price; an off-sphere card does not count toward the Mandate ("Sounds a fine trade off").

## Levers

- Income: `BASE_SOURCE_INCOME`, `ESSENCE_PER_THREAD_BY_TIER`; places `SOURCE_FLOWERING_MULTIPLIER`, `SOURCE_DR_BASE`, `SOURCE_CONTROL_SUSTAIN`, `SOURCE_UPKEEP_RISE_PER_PLACE`, `SOURCE_CONTESTED_PENALTY` (`src/data/essence-sources.ts`).
- `GOD_MOVE_PAYING_PLACES` (the map's marks) is copied from this model: retune it with `SOURCE_UPKEEP_RISE_PER_PLACE`.
- Pools: `BASE_MAX_ESSENCE`, `MAX_ESSENCE_PER_THREAD`.
- Prices: `NUDGE_ESSENCE_COST_SCALE`, `SPHERE_DISCOUNT`, `COMPANION_COST_PER_BOUND`.
- What only play can tell (steps a day, what a hand asks, how much of a place's pay is realised) is the `MEASURED` block in `scripts/economy-model.ts`. Recalibrate it from `npm run tune:reading -- --play --economy` after a change to scenes or places.

## How it is measured

- `npm run model:economy` plays the standard game day by day: income by source, hands asked, spent on cards, map and bindings, pool fill, rung and circle. `-- --policy alone|three|frugal|greedy` and `-- --set name=value` try other players and levers. `economyModel.test.ts` fails when the standard game runs dry or the year no longer fits.
- `npm run design:moved` shows what a change moved in the model.
- On 2026-12-22 the standard game: 28 days, 54 story steps, three mortals bound, four places, income buys 51% of what hands offer, pools 15 to 39% full.
- Limits of the model: one pool instead of twelve, averages, knows card prices and not card effects.

## Open

- Places one to three pay back in days; whether a fourth is worth holding in a 28-day game should be rechecked against the model.
- The dearest thread's upkeep rises as fast as its pay, so deepening the First's thread earns nothing more.
- Is binding every offered mortal always right? Not modeled, and easier since 12-29 (the bind no longer draws on the story pool).
- A god who claims from afar every second day goes broke in a place-rich world (seed 7: 12 places, pools 1% full, Dominion won about day 23); four places stay healthy.
- No sink for full pools late in the game (proposed: the god's works on held ground).
- A rising claim price is not built. (What a claim would pay is in its mark's hover on the map.)
- The older `npm run model:power` and `npm run model:god-cards` still assume the long age.
