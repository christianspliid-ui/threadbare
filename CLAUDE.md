**Threadbearer** ([threadbearer.co](https://threadbearer.co)) is a god-game that tells fantasy stories: React + TypeScript + Vite, raw Three.js for the map. The repo is named `threadbare`.

Read [`GAME.md`](GAME.md) (what the game is today) and [`NEXT.md`](NEXT.md) (what we are fixing, in order) before you start. Trust the code over any document, including this one.

## How we work

One director decides what is built next and is judged by how the game plays. Christian plays each build and reacts. There are no tickets, plan documents, status notes or approvals.

1. Play the current build from the front door. Write down what a player hits.
2. Pick the top items in `NEXT.md`, build them, merge when the checks pass.
3. Before a build goes to Christian, run `npm run play:smoke` (it must pass) and `npm run play:run` (read its transcript and its failures).
4. Send Christian one message: the link to play, three things that changed, what to try, two or three questions. Add the build to `scripts/steering/builds.json`.
5. His reply reorders `NEXT.md`, and his words and verdict go into the build's row. Update `GAME.md` when the game changes in a way a newcomer would need to know.

Christian is chat-only and reads plain language. He does not read diffs, pull requests or code. Every file, pull request or game screen you mention to him is a clickable link. Decide technical matters yourself and report them in one line. Ask him first only for things that cannot be undone and for real forks in what the game is about. Tone and feel are his final call. Push back when you think he is wrong.

Add a rule to this file only after a real failure shows it is needed, and prefer a check that runs over a sentence that warns.

## Steering tools

One list and the views that feed it. [`NEXT.md`](NEXT.md) is the only list of what to work on: ten goals at most, in order, each naming the scorecard rows or the picture that says it is met. A finding from any view goes under its goal there, never into a list of its own (`npm run check:steering` fails otherwise).

These win over every older guide. A skill in `.claude/skills/` loads by itself on words like "style" or "UI" and may name an old file as the authority; `STYLE.md` and anything under the archive are examples. When a skill or an old document disagrees with the views below or with the code, it is the skill that is wrong: fix it in the same build. `check:steering` counts the dead file pointers in the skills and only lets the number fall. (Written after a thread worked from the outdated `STYLE.md` on 2026-12-12.)

- **Dashboards**, [threadbearer.co/dashboards](https://threadbearer.co/dashboards/): what the game does in played ages. The Game evals scorecard groups its rows by what the game should feel like in Christian's words and shows the goal each row stands for; "What to look at" lists the alarms. Read both before picking a goal, and say which row a build should move. A tab opens by hash (`/dashboards/#dice`). Rows live in `public/dashboards/evals.js`; add one when a played build shows a problem a number could have caught. A target is a guess until Christian agrees it (`TARGETS_AGREED`).
- **Builds**, `scripts/steering/builds.json`: one row per build sent to Christian, with the rows it aimed at, and his words and verdict once he answers in chat. The Builds tab shows whether the rows moved. Agent players ([`scripts/agent-player/README.md`](scripts/agent-player/README.md)) play twice a week and when he has no time.
- **Symbols**, [threadbearer.co/symbols](https://threadbearer.co/symbols/) (`public/symbols/`): every mark a player reads, what it means, where it appears, its hover, and which marks still mean two things. Before you add or change anything a player sees often, find its row; a new scale gets a row. `npm run symbols:icons` after an icon change (a test fails otherwise), `npm run symbols:capture` after a visible change to a scale.
- **Art style**, [threadbearer.co/style](https://threadbearer.co/style/) (`public/style/`): the look every new picture follows (the game's card and scene art), a reference shelf taken from the game, the art that is off the look, and how to make an image with Nano Banana. Start any picture from its shelf. `STYLE.md` is retired and only points there.
- **Word list**, [`Docs/ubiquitous-language/`](Docs/ubiquitous-language/README.md) (in game at `/?view=ul`): the one name for each concept, used in code, tooltips and messages to Christian. Search it for a term; its index is 46 KB, so do not load it whole. A new concept a player meets gets an entry in the build that adds it. Each row on the symbol page names its entry and the dashboard that measures it.

## Game design

One short page per system of the game in [`Docs/design/`](Docs/design/README.md): what it is for, what it feeds and is fed by, what Christian decided in his words, its levers, how it is measured. Read the index and the page for the system you touch (`npm run design:for` lists them from your changed files), never all of them.

- **Ask the `game-designer` agent** (`.claude/agents/game-designer.md`) before you build a change to how the game plays, and again on the finished change before the pull request. Give it the plan or the diff, not your conclusion. It holds the design and the models so you do not load them, and it is a second read that is not anchored on your plan. Skip it for a bug fix, a refactor or prose that changes no rule.
- `npm run design:moved` shows what your change moved in the models. Say in the pull request which numbers moved and that you meant them to.
- A build that changes a rule, a connection or a lever changes its page in the same pull request, and Christian's words on a system go under that page's "Decided" with the date. `npm run check:design` fails when a page names something that is gone or grows too long.

(Written 2026-12-22. The word list, the canon pages and the vision notebook each held the design before; none was read at the moment of building, and the economy and loop models then found a game a year and a half long with two ways to win that nothing could reach.)

## Symbols over words

Christian, 2026-12-11: "move the concept word to the tooltip, use the icon in the UI is the general rule." Anything a player sees often is a number or a mark on screen, with its word in the game's `Tooltip`. Story prose, names and the choices themselves stay words. One mark, one meaning: check "Same mark, two meanings" on the symbol page before you reuse a shape. This replaces the old "words, never numerals" and "pips annotate words" laws (Law 13, Law 15) that many code comments still cite; where a comment cites them, follow this rule. It is written here because the game once drew odds and difficulty as marks and drifted back to words.

## Running the game

Node 22+. `npm install` · `npm run dev` · `npm test` · `npx vite build` · `npm run cli -- --seed 42 --map medium` (headless).

- Front door: `/`. Seeded game with a bonded First: `/?view=game&seeded&size=medium`. Meet the First: `/?view=game&firstunmet&size=medium`.
- In a browser tab, `await window.__DEBUG.tick(n)` runs n ticks; `await window.__DEBUG.dismissBeats()` clears story beats. The full API is `src/debug-bridge.d.ts`; most calls return Promises.
- More URLs and CLI commands: [`Docs/dev-quickstart.md`](Docs/dev-quickstart.md).
- The game fills exactly one screen at 1920×1080 and 2560×1440. Nothing scrolls the page and nothing renders below the fold.
- `main` deploys to Vercel on merge.

## Checks

CI runs on every pull request: `npm test`, `npm run check:typecheck` (never `npx tsc --noEmit`, which is a no-op here), `npm run lint:laws`, `npm run check:steering`, `npm run check:design`, the content checks and `npx vite build`. Run the ones your change touches before you push. `npm run test:heavy` runs nightly on CI. Do not skip or disable a test to get green.

## Priorities, in order

1. **Tunable** — every magic number is a named constant.
2. **Inspectable** — flat state, pure functions, a trace of why things happened.
3. **Deterministic** — seeded randomness everywhere; same seed and inputs, same result. `Math.random` in the engine is a lint error.
4. **Fail-soft** — the tick loop never throws; missing data falls back.
5. **Story over mechanical perfection.**
6. **Add before you rewrite.**
7. **Measure before you optimise.**

## Settled architecture (do not revisit)

- Everything in the world is a graph node or edge. Relationships are edges, never property fields. Check `src/types/graph.ts` before inventing a node or edge type.
- Reaches (what you do) and Spheres (what fuels it) are separate axes.
- Ascendants use the same prerequisite system as mortals.
- Position is hex → location → sublocation through one `located_at` edge. A sublocation is a `location` node with `parentLocationId`; use the helpers in `src/engine/sublocationShape.ts`, because `getNodesByType('location')` returns both tiers.
- Awareness between actors is by hex distance, not by location hops.
- The world graph is mutated in place. Detect change with `worldVersion` / `structuralCacheVersion` via `touchWorld()` / `touchStructure()`, never by object identity.
- Engine caches belong to the session (`SimulationRuntime`), never to module scope.
- The distance matrix covers the place tier only and is capped at `MAX_DISTANCE_MATRIX_SIZE`.

Already tried and rejected: classical stats (STR/DEX/INT), a fixed rival pantheon, pure-template prose, pure LLM-generated content, an action wheel, capped action slots, React Three Fiber, 3D GLTF models on the map, an SVG hex map.

## Archive

The earlier setup (rule pages, 52 skills, plan and status documents, the vision notebook) is on the branch `archive/2026-12-04-before-director`. Read an old file with `git show origin/archive/2026-12-04-before-director:<path>`. A skill in `.claude/skills/` holds only lessons the code cannot tell you (a trap, a failed approach, a standing rule for prose). It never restates the code, a constant or a process. The long skills removed on 2026-12-12 are at `git show 64645caac:.claude/skills/<name>/SKILL.md`.
