# What is next

At most ten goals, in order, each written as something a player would notice. Christian's feedback reorders this list. Remove a goal when a played build shows it is met.

Reordered 2026-12-04 after the first full run (see `GAME.md`) and Christian's words on how the game should feel.

## Goals

1. **The First stays a person after the opening.** What the opening said about her, and what you chose for her, comes back in her scenes. Her story has a thread a player could retell. Found in a played age (2026-12-04): the chosen path already leans her scenes (`FIRST_PATH_PULL`, the "Fits the warlord of the loyal" line) and year one fits it, but by year two the fitting stories in reach are used up and she reads stars and traces ley lines. What never returns is the opening's own premise (the wall-watcher who heard something below the wall), the dilemma you nudged, and anyone she met. The ending called a warlord "a pathfinder to the last". Built in the second build: the wall-watcher's opening comes back four times in an age: "Word from the Wall", "The Third Watch" in the first summer, the watch's answer in year two and "The Empty Post" near the end (`src/data/encounters/first-thread-sentinel.ts`). Still open: the other 23 opening vignettes have no thread, the dilemma you nudged never returns,.
2. **A story is never told twice in one run.** In the second build each story is told once (`PAUSED_STORY_MAX_TELLINGS`), and a played age went from 8 stories with 4 repeats to 13 stories with none. After a long drought a told story returns only when no untold one is in reach. Still open: it is measured on one seed only. `npm run play:run` fails on any repeat.
3. **The map is an atlas.** Painted, named, worth browsing, and it shows where stories are happening. In flight: the dark map (pull request 2894), then the river redraw.
4. **Year one is quiet enough to hear the story.** Done in the first build: news about places you hold no thread to no longer pops up. Still open: ten new panels in the first year, and the chronicle's volume.
5. **There is something to do between scenes.** The cards in hand are asked for, and using them changes what happens next.
6. **A hunt runs on what the hunter has heard, and you can follow it.** A mortal with a vow hears a rumour, goes there, asks, and picks up the next lead. Each stop can be a scene. Today the avenger always knows where the enemy is and sets out only within 12 hexes, and no vow or hunt reached the player in a full run. The remaining wants builds wait on this.
7. **Scene cards belong to the scene.** Fewer standing cards, each with its own picture, and more cards written for the moment.
8. **The ending retells the run.** The scenes, choices and cool failures come back, and the two ending screens agree. Done in the third build for the First: the ending says what you chose her to become beside what the world came to call her, retells the last two scenes of her own thread, and no longer says "lived to see the age end" about a First the Threads row calls "Gone" (`firstFate` in `src/engine/twilight.ts`). Still open: the other mortals, your own choices, and the second screen, which is the ordinary game frame with a paused clock.
9. **Generated names keep the tone.** No "Sublocation Type.healing Spring", no "Horsepolis" beside "Wraithwood". Done: scene prose no longer calls a person "the agent". Done too: a building raised during play keeps its plain noun ("smithy", not "Sublocation Type.smithy"). Still open: "Horsepolis" beside "Wraithwood".
10. **A long run stays smooth.** Measure a full age on a real graphics card first. Measured in the headless engine on 2026-12-05 (`npm run cli -- --seed 42 --map medium`, then `tick 500` and `profile 30`): a tick costs about 0.45 s at the start and about 0.95 s by tick 530, with spikes to 1.5 s. The number of people grows from 575 to 1,236 in that time. Two phases grow far faster than the population: `effect_tick` (14 ms to 190 ms) and `intelligence_decay` (near 0 to 87 ms). `agent_decision` (139 to 190 ms) and `unified_action_progress` (83 to 127 ms) are the other large ones. Done: `effect_tick` no longer copies its whole state table once per person (190 ms to 99 ms). Still open: `intelligence_decay` rebuilds every record every tick, `agent_decision` and `unified_action_progress` are the two largest, and nobody has asked whether the world should hold twice as many people by year two at all.

## Seen in the pictures, not yet fixed (fourth build, 2026-12-06)

Fixed in the fourth build: the scene's lit button leads to the cards, story and ending prose read at one size, Continue is a button, the two legends retire by themselves, "the" is no longer underlined, "Agent Thread" is "Mortal Thread". Fixed in the fifth: journey visions use the mortal's own pronouns, the meeting screen's instruction is readable, the opening says its three pictures are a choice.

- Settled (Christian, 2026-12-06): a scene is the story first with the hand of cards a scroll below, "if we can scroll it is fine". Do not shrink the cards for this alone. "Mortal Thread" is "fine for now".
- Settled (Christian, 2026-12-06): the encounter's "Aim" and "Risk" lines are "really helpful". The aftermath must land as a payoff, good or bad: a great story with interesting consequences (penalties, changes to the world, rewards). Since the eighth build it opens with a coloured verdict, then the result, then what changed, then the story.
- The aftermath's rows of what changed are still cryptic: "Bond · Kael Thornweaver's reputation ▲▲" and "Boon · Star ▲▲" do not say what happened in words, and the legend under them takes two lines. This is the next step toward the payoff.
- **Losses must carry consequences.** `npm run census:losses` (2026-12-06): of 546 paths through 401 encounters with an authored ending, 24% have their own loss ending, 35% have one ending written to hold either way, 23% have only a win ending and 18% leave nothing. 70% of loss endings open no thread forward. Christian: "just failing with no consequence is boring". Done in the ninth build: a failed final step loses the encounter (`FINAL_STEP_FAILURE_LOSES`; before, a `continue_weakened` step could never lose it), a loss never shows a win-shaped ending, and a loss that names nothing gets one derived row. Still open: written loss endings for the 23% and 18%, most-met encounters first, and losses that plant something visible in the world (a grudge, a scar, a threat) instead of a hidden mark. Look at any lost ending with `LOOK_QUERY='spawn=<template>&outcome=failure' node scripts/look.mjs aftermath`.
- **More mortals.** Christian chose "Both" (2026-12-06): people met in the First's scenes are offered two or three at a time as a moment (want, strength, tie to the First, trouble), and the free pick with Mortal Thread stays. Today nothing invites a second binding and a full run never makes one.
- The ending's first sentence is machine-made ("Seren won The Third Watch. The work on Iron went well, and your cards held it.").
- The left rail still stacks two first-use hints with "got it" beside them. Showing one at a time would hide the "how to bind another mortal" hint behind the essence one, so the fix is to order them by what the player is doing, not to lower the cap.
- One meeting portrait ("The Silent Oracle") has its title painted into the picture, under the caption.
- `engagementWindow.invariant.test.ts` ("masters attempt harder content than experts") fails on `main` in the nightly heavy run. Find out whether the rule or the test is wrong.

## The director's own loop (Christian, 2026-12-04: "you need an inner loop that runs super effectively")

The first full run took the director two hours, most of it fighting the browser. Fix that before the third build.

- **Done: a player script in the repo.** `npm run play:run` plays an age from the front door with the real buttons in about 13 minutes, writes `.cache/play-run/transcript.md` and a screenshot per season, and fails on repeated scenes, leaked name keys, stops it cannot pass and page errors. Read the transcript before every build goes to Christian.
- **Done: a picture of every screen.** `npm run play:run` saves each new screen to `.cache/play-run/screens/`, and `node scripts/look.mjs scene` (or `aftermath`) shoots one screen in seconds against `npx vite --port 5199 --strictPort`. Look at the pictures before every build; the fourth build's list came from them.
- **Still open on the script.** The second ending screen is not captured well. A tick costs 0.3 to 0.5 seconds from the first season: find out why.
- **Add a check when a played build shows a new kind of problem.** They live in `scripts/lib/play-transcript-checks.mjs`.
- **The test suite earns its keep or goes.** About 1,800 test files were green while a full run met repeated stories, a leaked name key and two ending screens that disagree. Measure what the suite costs (run time, tests that only pin a constant or a sentence) and what it catches, then tell Christian what would be cut before cutting anything.
- **Seeing the map.** Confirm screenshots of the Three.js map are faithful in the headless browser, or find a setup that is.

## Housekeeping (not player-facing, do when cheap)

- Trim `package.json` further; many census and measure commands are unused.
- Remove `.github/workflows/linear-autoclose.yml` once the pull requests still carrying ticket numbers have merged.
- The required check named "Docs gates" is now an empty job in `ci.yml`. Drop it from the branch ruleset, then delete the job.
- Refresh the ten kept skills on first use; they still point at archived pages.
- Reference pages under `public/` (interface map, design wiki) are frozen copies.
- `npm run play:smoke` only boots the seeded game. Teach it to click through the front door and one scene.
