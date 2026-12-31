---
system: Mortals
read_when: you change the First, binding, how a mortal chooses, wear and endings, wants or hunts
code:
  - src/engine/lossWear.ts
  - src/engine/firstThread.ts
  - src/engine/threadedChapters.ts
  - src/engine/roadCompanions.ts
  - src/engine/threadingRite.ts
  - src/engine/coldOpen.ts
  - src/engine/crossroads*.ts
  - src/engine/wantAim.ts
  - src/engine/wantEndings.ts
  - src/engine/aspects.ts
  - src/engine/phaseQuintessence.ts
  - src/data/road-companion-constants.ts
  - src/data/influence-content.ts
  - src/data/aspect-content.ts
  - src/data/agent-behavior-constants.ts
  - src/data/encounters/first-thread-*.ts
  - src/data/journey-content.ts
---

# Mortals

## What it is for

The people the player follows. Christian, 2026-12-04: "the opportunity to follow characters and stories and the deep character progression and development through a tumultuous and interesting journey filled with challenges and wins and losses"; and "some of the agents are alive ... they make decisions themselves and you can only influence and nudge them."

A game holds three to six mortals. The First is the main character: a game is her whole journey.

## How it connects

- **A mortal chooses for herself** from one scored board (values, wants, distance, bonds). The god only leans: the Crossroads shows the roads she weighs, each with a balance, and one press puts the god's weight toward or away from one. Anything that should change what a mortal does goes in as a pull on that board, never as an order.
- **The First** is chosen in the cold open; her choice sets the god's hunger and spheres. Her own story returns in chapters timed to the seasons, and her journey (Call, Trials, Crisis, Ordeal, Return) is scheduled by the Doom. A won age waits for her Return. See loops and age-and-winning.
- **Binding** more mortals: the free-pick card (Mortal Thread) comes to the hand once the First has closed two stories (the bind lesson, screens-and-text); the game offers three people from the First's road on about days 4, 8, 12 and 16, none after autumn begins; each costs essence, more for each already held (economy). A bound mortal's stories then stop for the player like the First's. Bound late, she gets no full arc.
- **A thread deepens** by tier with time held. Tier raises the essence the thread pays, and the top tier opens the Apotheosis, one of the four ways to win.
- **Loss wears a mortal down.** Lost stories lower quintessence; low quintessence raises the chance her story ends in death, madness, grief or another ending. Chores do not wear. The player reads it in three places, all from one sum (`storyRiskOf`): a meter on the mortal's row, a "Story ends N%" chip on the scene's At stake line, and the Worn down row after a loss, which gives the chance for the next loss. So difficulty, cards and the economy together decide how many a game loses.
- **A lost story feeds the Doom**, and a lost mortal no longer pays essence or wins stories toward Legend.
- **Wants** (a vow, an enemy, a chase) pull on the mortal's board and have endings; a hunt should surface as scenes.
- **Where she stands matters**: inside the god's circle the cards count more, on held ground her step is easier (map-and-places).

## Decided

- 2026-12-06: "i expect in a game you have maybe on average 3-6 agents to manage."
- 2026-12-06, decision card: mortals after the First join "Both" ways: offered from the First's story, each with a want, a strength, a tie and a trouble; and by free pick of anyone in sight.
- 2026-12-22, on the free-pick card waiting until a story or two with the First is done: "yes".
- 2026-12-10: "as the losses mount the quintessence stat should fall. as it falls towards 0 the likelyhood of loosing the agent to death, insanity, grief, or any other interesting agent story ending condition should increase".
- 2026-12-13: a game should lose "between 1 out of three and 1 / 4" of its mortals.
- 2026-12-11: "leaning works on agents, direct control on god".
- 2026-12-28, on leaning: "some kind of balance or weight where you either put your weight to one direction or the other. Use that as a general interaction, fast interaction, but then have the iconography show sort of what the leaning does by having different types of leanings." (Types read as the eight Reaches.)
- 2026-12-16: stories were made harder so a card is what saves a mortal.
- Wants: the designs "a want has an aim" and "a want has an end" stand; further builds wait until a played game shows the first wants are felt.

## Levers

- Wear and endings: `LOSS_WEAR_PER_LOSS`, `LOSS_WEAR_HEAL_PER_WIN`, `LOSS_WIN_RESTORES_QUINTESSENCE`, `STORY_ENDING_BELOW_RATIO`, `STORY_ENDING_MAX_CHANCE`, `STORY_ENDING_FIRST_CHANCE_MULT`, `CHORES_WEAR_MORTALS`, a card's `WEAR_CARD_WEAR` (bites if that story is lost). `QUIET_DEATH_SPARES_HELD`: no held mortal dies off screen.
- Leaning: `CROSSROADS_LEAN_*` prices, pulls; `CROSSROADS_LIFT_GRACE_TICKS`; `LEAN_PAYS_FROM_ANY_POOL_WHEN_SHORT`.
- Binding: `COMPANION_COURT_MAX`, `COMPANION_COST_PER_BOUND`, `COMPANION_OFFER_SIZE`, and the offer timing named in loops.
- Thread tiers: `TIER_PROMOTION_THRESHOLDS`, `ESSENCE_PER_THREAD_BY_TIER`. Apotheosis: `ASPECT_ELIGIBILITY_TICKS`, `ASPECT_REOFFER_COOLDOWN_TICKS`.
- The First's chapters: `src/data/encounters/first-thread-shared.ts`.

## How it is measured

- `npm run tune:reading -- --seeds 42,99,7,1,2,3 --bound 2 --play` gives held, lost, how and when. The wear constants barely move mortals lost; losses in a row do. Eighteen mortals cannot tell one in eight from one in four: use six worlds or more.
- **Scorecard:** `first-own-chapters`, `scenes-named-cast`, `held-keep-story`, `first-alive`.
- `npm run census:hunts` for vows and chases.

## Open

- Mortals lost is at the target: 6 of 18 in six modelled ages on 2026-12-28 (the First in 1 of 6), 7 of 18 on 2026-12-26. It was 13 before `HELD_STORY_WORST_STEP_FLOOR`; 0.35 did no better than 0.3, so look next at runs of losses, not the floor.
- `held-keep-story` tests a game nobody plays: the wrong yardstick for harder held stories.
- The First has nothing of her own after the first year's three chapters; everyday scenes cast "the Father", not named people who return.
- A hunter always knows where the enemy is; no vow reached the player in a full run (NEXT.md goal 9).
- Journey stage and thread tier come by the clock; scene selection does not read them. No way to let a mortal go.
- May mortals other than the First be offered the Apotheosis? Christian's call.
