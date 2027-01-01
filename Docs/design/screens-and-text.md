---
system: Screens and text
read_when: you add or change anything a player sees or reads
code:
  - src/components/**
  - src/index.css
  - public/symbols/**
  - public/style/**
  - src/data/opening-reveal-table.ts
  - src/data/lessons-content.ts
  - src/engine/lessons.ts
  - src/engine/phaseAscendantProgression.ts
  - src/engine/views/subjects/crossroadsRow.ts
---

# Screens and text

## What it is for

How every other system reaches the player. A system is not in the game until a player meets it on a screen, so each design ends here: which mark, which word, on which screen, and what it displaces.

This page holds the rules. The references are live pages, and they win over this one where they differ: the symbol page (`public/symbols/index.html`), the art style page (`public/style/index.html`), the word list (`Docs/ubiquitous-language/README.md`) and the tokens in `src/index.css`.

## How it connects

- **Every scale a system adds needs a mark** with one meaning, a hover with its word, and a row on the symbol page. Check "Same mark, two meanings" before reusing a shape.
- **A roll is a mark with its numbers in the hover.** The needle shows where the roll fell; "Needed 72 or less of 100. Rolled 81." is in its hover, and the exact chance is in the odds wedge's hover.
- **Every concept a player meets needs one name**, used in code, hovers and messages to Christian, with a word list entry in the build that adds it.
- **The always-on screen is a budget.** The game fills exactly one screen. Something always visible must say what it displaces (the day line takes the map's top 8 pixels). New panels arrive by use or one per story on the first map (loops).
- **The scene screen** is where the core decision is made (scenes-and-cards); marks there are read dozens of times a game, so they come first.
- **Prose** carries story, names and the choices themselves. Mechanics do not go in prose any more. The First's path still pulls her chapters, but no scene says so now (`FIRST_PATH_FIT_LINE_IN_STORY` off); it has no mark yet.
- **A lesson arrives quietly** (`LESSONS_ARRIVE_QUIETLY`). No pop-up: the control or card appears with a gold ring (`HAND_NEW_CARD_RING_MS`), one notice names it, the Chronicle notes it, and its rule is in its hover. The agent players of 2026-12-26 named the run of teaching pop-ups the worst part. Pool beats keep their pill.
- **Pictures** follow the card and scene art; every card, moment and place a player meets often should have one.

## Decided

- 2026-12-11: "things people are seeing a lot in the UI just needs a tooltip. And then in the UI, we can do it without text ... We can just do a number or an icon. That's just good UI. And that should be a rule all over." And: "move the concept word to the tooltip, use the icon in the UI is the general rule." This replaced the older rule that mechanics appear only as prose and never as numbers.
- 2026-12-11: "recurring text that fills a lot is a bad pattern"; "UI text must have great text economy and minimal redundancy."
- 2026-12-17: "Explanatory text should be tooltips, right? So it doesn't fill up, and I don't expect that I need to read it." No hint lines on the main screen.
- 2026-12-18: story text "still fantasy evocative but less poetic and a little more practically fantasy in its wording"; UI text "less is more", "more technical and easier to understand and less powerpoint slide talk". Earlier and still standing: plain narration with rare peaks.
- 2026-12-12, decision card: new art follows "A. Card and scene art". The oil-paint direction in the old `STYLE.md` was "left behind 9 months ago".
- 2026-12-06, on the story above and the cards below on the scene screen: "if we can scroll it is fine." Long prose is welcome where it is story.
- 2026-12-16: the first map opens quiet; the rest arrives by use or one per story.
- 2026-12-22: "people need an onboarding where they learn how to manipulate a single mortal. They learn how to move their god around and take control of the map, build things in the map, create line of sight ... building the tutorial into how the game slowly uncovers new functionality." The builder's reading, not his words: the order things arrive in is the tutorial: a control comes when the one before it has been used, told by its own hover (by one gift until 2026-12-26), never by a hint line.
- 2026-12-26, asked whether the god's map controls should keep being taught by pop-ups or appear quietly with the lesson in their hover: "Sure let's go with that" (quietly).
- Always dark, desktop only, 1920 by 1080 the floor.

## Levers

- What arrives when on the first map: `src/data/opening-reveal-table.ts`, `QUIET_FIRST_MAP`, `OPENING_FIRST_ARRIVAL_WAITS`, `FIRST_USE_CAPTIONS_ON_SCREEN`.
- The lessons: `LESSON_TABLE`, `LESSONS_ENABLED`, `LESSON_MOVE_IDLE_TICKS`, `LESSON_CLAIM_IDLE_TICKS`, `LESSON_SEEK_IDLE_TICKS`, `LESSON_BIND_STORIES`, `LESSON_BIND_IDLE_TICKS`, `PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE`, `LESSONS_ARRIVE_QUIETLY`, `HAND_NEW_CARD_RING_MS` (`src/data/lessons-content.ts`).
- One story on screen at a time: `STORY_FINISHES_FIRST`, `STORY_IN_FLIGHT_HOLD_MAX_TICKS` (`interruptRegistry.ts`). Until its ending is read or it is set down, no other story, vision or gift opens.
- Standing rules for building screens are in the frontend-ui skill; for prose and card names in the prose-content skill; for the map in the hexmap skill.

## How it is measured

- The symbol page's verdict column, retaken with `npm run symbols:capture`; `npm run symbols:icons` after an icon change.
- `npm run text:plain` for ornate wording; `npm run check:ui-debt` for raw elements.
- `npm run play:smoke` and `npm run play:run` play the real screens; `node scripts/look.mjs` shoots one screen.
- **Scorecard:** `reading-share`, `trips`, `first-scene`, `name-leaks`.

## Open

- Six of fifteen scales are still words only and the dot does six jobs (NEXT.md goal 7).
- No check yet fails when a label repeats on one screen.
- Lessons cover the god's map controls and binding. Rivals and the panels still arrive by gift or by turn; the Doom arrives with the Mandate, at its first mention, and shows the days left as a number. Sight and casting from anchors (map-and-places) is told in the hovers of First Devotion, the place cards and the Threads line; nothing shows it on the map itself.
- Is a first ten minutes that is 97% reading a fault? Christian's call.
- Many code comments still cite the retired "words, never numerals" laws; follow the 2026-12-11 rule.
