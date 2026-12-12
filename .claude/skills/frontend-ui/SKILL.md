---
name: frontend-ui
description: Standing rules for building anything a player sees in src/components/ or index.css. Load before adding or changing a component, panel, dialog, layout or style.
---

# UI: what the code will not tell you

The code is the reference: tokens in `src/index.css`, primitives in `src/components/shared/` (all shown at `/?view=styleguide`), frame in `src/components/Game/frame/`. For how things should look and which mark means what, use the steering views in `CLAUDE.md`. This page holds the standing decisions.

## Look

- Always dark. No light mode. Background never brighter than `--bg-surface`.
- Gold means "important" or "active". Use it sparingly.
- Things a player sees often are a number or a mark, with the word in the tooltip (`CLAUDE.md`, "Symbols over words"). Older comments that say "words, never numerals" are out of date.
- Progressive disclosure: hover, then click, then deep-dive. Do not frontload information.
- **Source of truth:** `src/index.css` tokens for colours; the art style page [threadbearer.co/style](https://threadbearer.co/style/) (`public/style/`) for pictures; the symbol page [threadbearer.co/symbols](https://threadbearer.co/symbols/) for marks. `STYLE.md` is retired (Christian, 2026-12-12).

## One screen

The game fills exactly one viewport at 2560×1440 (primary) and 1920×1080 (floor). Nothing scrolls the page and nothing renders below the fold. Frame sizes are CSS custom properties restated per screen tier; JavaScript reads the same numbers from `src/components/shared/layoutContract.ts`. Never hardcode a width that a token already names.

## Where new things go

- A fact about a subject (person, place, faction, item) is a row on its Inspector page (`DETAIL_PAGE_REGISTRY`). There is one detail surface, the Inspector. Never build a per-kind sheet, panel or profile dialog; the old ones were deleted.
- Open any subject with `useRefRouterContext()?.open(ref)`; `src/data/surface-registry.ts` decides the surface. Name a subject inline with `EntityLink`.
- A dialog is `Modal` at a size tier, mounted through `DialogHost`. A full-screen moment goes through `CeremonyHost`. An encounter plays on the Stage. Do not add surfaces to `GameView` directly.
- Something always visible must say what it displaces. The always-on screen is a budget.
- Never write a z-index number. Name a band from `src/components/shared/zBands.ts` (`Z_BAND`).
- Never put HTML inside the Three.js canvas. Use the HTML overlay layer.

## Building

- Use the shared primitives (`Button`, `Card`, `Modal`, `Tooltip`, `Chip`, `ListRow` and the rest). A raw `<button>` or a one-off card is debt. If a primitive does not fit, extend it.
- A new primitive must appear at `/?view=styleguide`; `styleguideSync.test.ts` fails otherwise.
- Data read from the world graph comes through a selector in `src/engine/views/` with `useView`, never a new graph traversal inside a component.
- Every interactive element has rest, hover, active, selected, disabled and focus-visible states. Never suppress `:focus-visible`.
- A game concept shown to the player carries its image, its tooltip and, where a page exists, its link. A bare name in a sentence does not count. If the surface cannot tell which words are concepts, have the producer declare them.
- A raw number or internal key that reaches the screen usually comes from an engine template string, not the component. Fix it at the source and ask what else that producer emits.

## Checking

Look at the result at 1920×1080, and at 2560×1440 when layout or type tokens changed. Read `innerWidth` and `innerHeight` in the same pass and report those. Check that nothing scrolls, nothing sits below the fold, the keyboard works and the console is clean. For the map, see the `hexmap` skill: a DOM snapshot cannot see it.
