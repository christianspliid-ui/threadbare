# Threadbearer as it is today

Written 2026-12-04 from the code and from one full run played from the front door to the end of an age. Keep it to one page. Correct it whenever the game proves it wrong. "What a player hits" is that first run's list with later fixes noted; what is open today, in order, is in [`NEXT.md`](NEXT.md).

## What the game should feel like

Christian's words, 2026-12-04:

> Like a mix between Eldritch Horror, Arkham Horror board games and Stellaris. It's this living, breathing, simulated world where you start small and you build bigger. That's from Stellaris. From Arkham Horror and Eldritch Horror, it's the opportunity to follow characters and stories and the deep character progression and development through a tumultuous and interesting journey filled with challenges and wins and losses across interesting character arcs. It's not that power fantasy, more as it's the interesting stories. It's not always success. It's just cool failures also. The feeling you should sit with when you're done is: I made a lot of choices, a lot of fucking funny things happened. The feeling that some of the agents are alive, that they make decisions themselves and you can only influence and nudge them. They're not just things on a board. Like in the old days when I opened an atlas book and just looked at the world and all the places and it just exhilarated my fantasy. So having the world as a central character, a world that's interesting with interesting places and factions, is also very important. The encounter and action systems is where you pull the character or the situation out in front of you and tell the story. And then also inspired by this Malazan Book of the Fallen large-scale cosmological battle between gods that are actually just aspects of reality that mingle and interact and shape the world through convergences and conflicts and tells us something about how it is to be human.

## What the player is

A newly woken god, an **Ascendant**, in a generated fantasy world that is already old. The god cannot act directly. It holds **threads** to mortals, starting with one, **the First**, and bends their stories by playing **cards** paid for with **essence** from eight spheres (Mind, Spirit, Force, Matter, Energy, Life, Time, Entropy).

## What a run looks like

A run is one **age**: about two and a half game years, 850 ticks, 25 to 40 minutes at normal speed.

1. **Front door** (`/`): title screen, New World.
2. **Opening** (the cold open, since 2026-12-11): the game opens on three mortals in the middle of something, one for each hunger. The one you reach for is your First, and she decides your hunger and spheres. Her first scene follows at once: the moment you saw her in, a few minutes on, with three cards (one leaning each way, one that steadies). Then you choose what she will become. The map opens clear with the clock running for one game day before her next story. You begin as "The Unnamed"; who you were, what you could not release and your name come back as three short screens through spring, each between two of her stories. The old long opening (remember, pour spheres, choose a court, then meet the First) is kept at `/?opening=long`.
3. **The map**: a hex map with a clock that runs by itself and stops when a scene needs you. Left rail: essence and cards. Right rail: threads and the chronicle.
4. **Scenes**: a written situation about the First in two or three steps. Each step you play cards or stay silent, read the odds as a chance wedge (the word, Doomed to Fated, is in its hover), and the answer arrives after the world has turned a little: when the scene comes back, a spark circles the wedge and stops where fate landed, inside the fill if the step held. The run above had 17 steps across 8 stories.
5. **Between scenes** the First does small jobs alone, claims roads and buildings, and has "journey" visions that ask you to pick a line. Rival gods and rulers scheme in the background. New panels unlock about once every two minutes through the first year.
   About once every season and a half the game asks **"Who else will you bind?"** and offers three people from the First's road, each with their tie to the First, what they are good at, a deed they are known for and their trouble. Binding one costs essence, more for each mortal already held, and their scenes then come to you like the First's. Every scene step that rolls offers you a hand. Bound mortals' stories come one at a time: while one is open, the others live their daily lives, and the one who has waited longest goes next. The Mortal Thread card still binds anyone in sight, to watch from afar.
6. **The end**: One age is one year of the god's life. Spring is the First's Call, summer her Road of Trials, autumn the Crisis and Ordeal, winter the Return and the end. The top bar shows the season and the age's number, and each turn of season writes a line in the Chronicle. The **Doom** bar fills and the age ends, or the **Mandate** is fulfilled first. The Mandate has four ways to win, all open the whole game, and the first one filled wins the age. A won age does not stop there: it runs on until the First's story reaches its Return (or, with no First, until the Doom's last stage), because a game is the First's whole arc. The ways to win: Remembrance (your spheres grow), Legend (your mortals win 15 stories with your hand in them: a card played or a compulsion), Dominion (they hold 28 places) and Apotheosis (one becomes your aspect). The Mandate window shows a bar for each. One screen names the doom, marks any honour the age earned (By a Hair when the doom lands with the Mandate at 90% or more, and one for each way to win, kept across games), says how the First ended and lists three things the world will remember. A second screen keeps a few "echoes" and offers a new world.

## What is strong

- The front door and the whole opening. Choosing the First and the first dilemma are the best three minutes in the game.
- Authored scenes: the leaning bell tower, the fallen silver drift, the mill lease. Short, concrete, with a real choice and failures that read well.
- The odds word, the helps and hinders lines, and "At this pace, Doom ends the age before your Mandate is fulfilled" are clear.
- The world has a written past and keeps moving.

## What a player hits

- **The game drops when the map appears.** After painted portraits come flat mustard hexes with a dot on them. Nothing on the map shows a story happening. This is the furthest thing from the atlas feeling. Since then the ground is painted (dusk), rivers join the sea as one water, and named places are painted landmarks with their names shown from far away. The First is ringed and named on the map, a scene that waits for you stands as a tag on its hex and opens on a click, and a scene that just ended shows how it went for a short while. The god's threads are drawn as glowing strands from the god to each threaded mortal and place, with light travelling along them. Every mortal you hold is ringed and named, and one who has set out shows the road ahead as a dashed line to a ring on the hex they are making for, with where, how far and for which story under their name (`map.heldMortals`, `MortalRoadsOverlay`). You cannot walk a mortal anywhere: the Move button sends your own presence, which uncovers the land around it. Where your presence stands is where your cards land: a card on land, a place or a person can only be played on the hex you are on, unless the card has a longer range (a hex mark and a number beside it in your hand: sight, dreams, whispers, a herald and a strike carry 2 or 5 hexes, scrying anywhere; `src/data/card-reach-content.ts`). A mortal or place you hold a thread to is reached through the thread from anywhere, and factions are not bound. What you can do is lean: the roads the First weighs next are numbered on the map and listed in a panel at its lower left, and pressing one lets you pay essence to tip the mortal toward it or away (the Crossroads; the mortal may still keep to their own road).
- **The First stops being a person.** The opening gives a wall-watcher who heard something below the wall. The run then sends her to read stars, collect tales, price a mill lease and claim three roads. Twenty openings now come back in her scenes (wall-watcher, saboteur, street orator, pit fighter, officer, diviner, spy, scout, shrine guard, blackmailer, smuggler, merchant, patron, counselor, rune cutter, fever healer, shrine keeper, mapmaker, oracle, mason), starting from the way her opening scene ended; for the other 4 nothing follows from who she is or from what you chose for her.
- **Stories repeat word for word.** Of 8 stories in the run, 3 were told twice, the first one within five minutes.
- **The player is a spectator between scenes.** The First's small jobs flick past on her card. The three cards in hand are never asked for. A full run can be finished by pressing one button.
- **Too many voices.** In year one: about ten "new beside the map" panels, dozens of rival and ruler notices about places never seen, a chronicle that passed 2,600 entries, a god sheet with twelve spheres and three signatures. The depth is not hidden. It is all talking at once.
- **Scene cards are mostly the same six.** Insurance, Heavy hand, Mercy, Boost, Omen and a trait card, all with one bowl picture. The cards written for the scene are the good ones and there are one or two per step. Since 2026-12-16 each kind of moment (a fight, a bargain, a prayer: the step's Reach) brings two cards of its own into the hand, every card moves the odds twice as far, a story that waits for you is harder before you play, and a played card says what it did in that moment's own words.
- **Wants, vows and hunts never surfaced.** In a whole age with one mortal, no vow, enemy or chase was shown.
- **The ending forgets the run.** It names the doom and three facts about spheres and places. None of the scenes, choices or failures come back. The second screen contradicted the first about the First's fate and kept "echoes" of three strangers.
- **Names leak.** "Rhoen's Sublocation Type.healing Spring", "Horsepolis", "Armory (Ardenmor Keep)".
- **It gets heavy.** By year two each tick took half a second in a software-rendered browser. Not yet checked on a real graphics card.

## What is under the hood

- `src/engine/` (about 530 modules): a tick loop of some sixty phases covering mortal decisions, movement, encounters, factions, armies and battles, economy, prayers, doom, omens and the mandate.
- `src/data/` (about 370 files): authored content. Around 780 scene contracts, 120 undertakings, 12 mandates, 7 dooms, card templates, cultures and names.
- `src/components/`: the interface. `Game/` is the main view, `HexMapV2/` the Three.js map.
- About 1,800 test files. The world is deterministic from a seed.

## How the run was played

Front door to the first map scene by hand. Then a script that pressed the real buttons and logged every scene, playing a card on two steps of three, to autumn of year 2. The last 230 ticks were fast-forwarded without choices because the browser had slowed. The ending was read by hand.
