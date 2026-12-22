---
system: Principles
kind: principles
read_when: any change to how the game plays
---

# Principles: what never changes

A change that breaks one of these makes a different game. Say so and stop; it is Christian's call, not a technical one.

## What the game is about

Christian, 2026-12-04, in full in [`GAME.md`](../../GAME.md): Eldritch Horror and Arkham Horror meets Stellaris. In the order a player meets it:

1. **Characters with arcs and cool failures.** "It's not that power fantasy, more as it's the interesting stories. It's not always success. It's just cool failures also."
2. **Mortals who are alive.** "They make decisions themselves and you can only influence and nudge them. They're not just things on a board."
3. **The world as an atlas.** A world "that's interesting with interesting places and factions", worth browsing.
4. **Gods as forces of reality**, in the background, shaping the world "through convergences and conflicts".

The feeling at the end: "I made a lot of choices, a lot of fucking funny things happened."

## The rules that follow

- **The player is a god, never the protagonist.** A choice offered to the player is something the god does. Cards bend the odds, fate picks the outcome, the mortal decides the fork. "Leaning works on agents, direct control on god" (2026-12-11): the god moves its own presence freely and never walks a mortal. A design that says "the player clicks and the mortal does X" is a different game.
- **Scenes are the game.** "The scenes (encounters) and undertakings are the meat and potatoes of the game, the rest is the canvas" (2026-12-09). A system earns its place by feeding scenes: giving them stakes, cast, consequences, or something to spend.
- **One story at a time.** Scenes all the time, but not in parallel: "interspersing chapters of scenes between each other ... is hard to follow (context switching)" (2026-12-09).
- **A loss must leave something.** "Just failing with no consequence is boring" (2026-12-06). A failed final step is a loss, not a costly win. The aftermath is "a dopamine payoff ... either good or bad".
- **Interesting decisions.** "Games are about interesting decisions and stories" (2026-12-18). Options offered together must be distinct trade-offs. A choice that is always taken is a click, not a choice.
- **Story over mechanical perfection.** When a rule and a story pull apart, the story wins. Ask: does this produce a moment the player could retell?
- **Start small, build bigger.** The god grows through one year (2026-12-11): young in spring, "becoming powerful" in summer, in autumn "at the peak of your powers and wisdom", and winter is "settling and getting ready for the next cycle, the next incarnation".
- **A game is measured in story, not minutes.** "A full story arc for the first is a good size of game"; "a human should be able to play it casually within 4 hours" (2026-12-11). Never quote simulated minutes as game length.
- **It may be dark, not gratuitous.** "A child dying is ok, as long as it is not gratuitous violence but the story has a purpose and the death is emotionally poignant" (2026-12-17).

## Tensions to hold, not solve

From the archived vision notebook; still the right questions for a review.

- **Emergent against authored.** The simulation makes situations, authored scenes frame them. Drifting to emergence: prose that could be about anyone. Drifting to authorship: the same scene twice in a game.
- **Divine distance against attachment.** Too distant: the player cannot name a mortal. Too attached: a death is a reason to reload.
- **Legible against mysterious.** Too legible: one best strategy. Too mysterious: the player cannot say why the last card did what it did.
- **Depth against breadth.** Three to six mortals (2026-12-06). More mortals should mean each story comes round less often, not a faster game.

## How design questions are settled here

- **Numbers come from a model.** Christian, 2026-12-22: "instead of asking me if it feels right or sounds right, actually model it right." Derive a balance, price or pacing number from the standard middle-of-the-road game ("not a rush, not a super boom strategy"), check it in simulation, report what it shows.
- **Christian decides what the game is about, tone and feel.** Ask him only for a real fork in what the game is, or something that cannot be undone. Give the context in plain words and show a visual choice as a picture; never refer to old work by date or ticket as if he remembers it.
- **Everything else is decided by the builder**, reported in one line, open to his veto. Mark your own readings as yours on the page; only his words go in quotation marks.
- **Every magic number is a named constant with a switch where the behaviour is new**, so a simulation can sweep it (`npm run sweep`).
- **A feature exists when a player meets it.** Engine, content and screen together; engine code that no scene, card or screen shows is not done.
- Architecture that is settled, and approaches already tried and rejected, are listed in [`CLAUDE.md`](../../CLAUDE.md).
