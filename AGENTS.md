This folder contains The Fantasy World Simulator — a systemic god-game/rogue-lite narrative simulation built in React + TypeScript + Vite.

## Read CLAUDE.md First

**`CLAUDE.md` is the single source of truth for how work is coordinated in this repo.** Read it before anything else; this file only carries the prototype/tooling notes below.

Short version: all Threadbare agent work runs in **Claude Code** against one queue, **Ready for Dev** in Linear (Threadbare team). Design and execution are *session types*, not separate runtimes — a design session authors plan docs and hands off via a Linear state transition plus a coordination-block comment; an execution session starts with `/pull-work`, claims before reading, holds WIP=1, and commits with `Fixes THR-XX` so the merge-to-main auto-close fires. Never `save_issue(state:"Done")` by hand.

Retired lanes — do not act on references to them found in older docs: **Codex** and the `Ready for Codex` queue (2026-06-23, THR-486), and **Cowork**'s role in Threadbare along with the `plan-pending-commit` / `flush-plan-docs` machinery (2026-07-21, THR-654). `.planning/BACKLOG.md` and `.planning/HANDOVER.md` are retired (2026-04-13); only `.planning/ROADMAP.md` remains as a legacy milestone overview.

## Running the Prototype

**Prerequisites:** Node.js 22+ and npm 10+.

```bash
npm install    # first time or after pulling new dependencies
npm run dev    # start Vite dev server with hot reload
```

| Command | What it does |
|---------|-------------|
| `npm run build` | Type-check + production build (outputs to `dist/`) |
| `npm test` | Run all tests (vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run validate-model` | Validate world-model.json integrity |
| `npm run generate-vault` | Regenerate Obsidian vault from world-model.json |
| `npm run generate-hex` | Generate a hex tile image (requires Python + API key) |
| `npm run cli` | Interactive REPL for headless game testing (see below) |

**Dev Quick-Start URLs** (append to `http://localhost:5173`):

| URL Param | What it does |
|-----------|-------------|
| `?view=game&seeded` | **Primary dev view.** Full game with pre-seeded ascendant identity (Witness/mind+spirit) AND The First agent ("Kael Thornweaver") already bonded. Use this for all testing that needs a valid game state with threads. |
| `?view=game` | Quick-start game view — ascendant archetype only, no identity, no First. Use when testing the MeetTheFirst flow itself or identity-less paths. |
| `?view=glow` | Magic glow tile preview |
| `?view=cms` | Content browser |
| `?nofog` | Disable fog of war (fog is ON by default). Combinable: `?view=game&seeded&nofog` |

**For all testing, use `?view=game&seeded`** — this skips the remembrance flow, ascendant selection, AND the Meet The First encounter, loading directly into a fully populated game with a bonded First agent. Only use bare `?view=game` when testing identity-less paths, and only test the worldgen/selection/remembrance screens when those screens are the subject of the test.

**Note for Cowork/Codex sessions:** The sandbox VM has isolated networking. Use `npm test` and `npx vite build` to verify (for types see the Pre-commit note on `tsc -b`; `tsc --noEmit` is a no-op here). The user must run `npm run dev` on their own machine.

### Headless CLI (`npm run cli`)

An interactive REPL for testing the game engine without a browser. **Use this for verifying engine behavior after changes** — it runs the real `initializeGameState` → `runTick` pipeline headlessly.

```bash
npm run cli                          # default seed 42, medium map
npm run cli -- --seed 99 --map small # custom seed + map size
```

Key commands at the `fws>` prompt: `tick [N]` (advance ticks), `run [N]` (auto-run at N ticks/sec), `pause`, `status` (game overview), `agents`, `agent <name>` (inspect one), `events [N]`, `doom`, `mandate`, `essence`, `encounters`, `factions`, `traces [N]`, `graph` (node counts), `eval <expr>` (JS with `state` in scope). Type `help` for the full list.

**When to use the CLI:**
- After modifying tick phases or orchestrator logic — run `tick 30` and check `status` + `events`
- After changing agent decision/movement — inspect with `agents` and `agent <name>`
- For pipeline throughput checks (NFP #7 in Pre-Commit Checklist) — `run 5` for 30+ ticks, then `encounters`, `factions`, `traces`
- Quick smoke test after engine changes when you can't run the browser

### Debug Bridge (`window.__DEBUG`)

Dev-only API exposed on `window.__DEBUG` (tree-shaken in prod). Use from `preview_eval`, `javascript_tool`, or browser console.

```javascript
// Debug panel control (opens panel + enables tracing automatically):
window.__DEBUG.openDebugPanel()
window.__DEBUG.closeDebugPanel()
window.__DEBUG.toggleDebugPanel()

// Direct trace access:
await window.__DEBUG.enableTracing()
const traces = await window.__DEBUG.getTraces()
await window.__DEBUG.clearTraces()

// Health & diagnostics:
await window.__DEBUG.getHealthReport()
await window.__DEBUG.exportDiagnostics()
await window.__DEBUG.getCrashLog()

// Navigate to an agent — zoom camera to their hex and open their detail panel:
window.__DEBUG.gotoAgent('agent-id')        // exact id
window.__DEBUG.gotoAgent('abc123')          // partial id prefix
window.__DEBUG.gotoAgent('Serafina')        // partial name match (case-insensitive)
// Returns true if found, false if no match

// List action templates that can be fired on agents:
window.__DEBUG.listActions()               // all actor-targeting templates → [{id, name, sphere, reach, essenceCost, steps, scale}]
window.__DEBUG.listActions('Serafina')     // same list, but returns [] if agent not found (existence check)

// Fire an action on an agent immediately (bypasses UI animations, deducts essence):
window.__DEBUG.fireAction('Serafina', 'action.charm.heart')   // exact template id
window.__DEBUG.fireAction('abc123', 'charm')                   // partial template id/name match
// Returns {success, actionId, templateName, message}

// Encounter log export (returns TSV strings):
const summary = await window.__DEBUG.getEncounterLogAll()   // { trackedAgentCount, totalEvents, agentIds }
const logs = await window.__DEBUG.exportEncounterLogAll()    // { allAgentsTsv, perAgent: [{ tsv, filename }] }
```

See `src/debug-bridge.ts` for the full API and `src/debug-bridge.d.ts` for types.

## Documentation Strategy

Three surfaces, each with a distinct purpose. Full ownership rules and duplication policy: **`Docs/documentation-ownership.md`**

- **Obsidian vault** — Domain model: systems, mechanics, terminology (wikilinks). Read `Index.md` first.
- **Repo `.planning/`** — Legacy milestone roadmap (`ROADMAP.md`) and pre-Linear history (`BACKLOG_HISTORY.md`, `HANDOVER_HISTORY.md`). `BACKLOG.md` and `HANDOVER.md` retired 2026-04-13.
- **Repo `Docs/`** — Implementation rationale (`plans/`), changelog, UI patterns, project status, ubiquitous language
- **Linear** ([Threadbare team](https://linear.app/threadbare)) — Issue tracking, handoff comments, project milestones, agent coordination state

*Notion content migrated to Obsidian 2026-04-04. Dilemma templates remain in Notion pending TypeScript import.*

## Key Links

- **Backlog & issue tracking: [Linear (Threadbare team)](https://linear.app/threadbare)** — single source of truth for all issues, states, and dependencies
- Linear coordination protocol: `Docs/plans/2026-04-13-linear-coordination-protocol.md`
- **Roadmap milestones: [Linear Projects](https://linear.app/threadbare/projects)** (lifecycle: Idea → Next → Research → Discovery → Now → Done)
- Legacy milestone roadmap: `.planning/ROADMAP.md`
- Pre-Linear completed-item archive: `.planning/BACKLOG_HISTORY.md`
- Obsidian vault index: read via Obsidian MCP → `TheFantasyWorldSimulator/Index.md`
- Documentation ownership: `Docs/documentation-ownership.md`
- Integration wiring checklist: `Docs/plans/wiring-checklist.md`
- Impediment log: `Docs/impediments.md` · Retrospectives: `Design/retros/`

Design docs live in `Docs/plans/` (named `YYYY-MM-DD-topic.md`). Find them by browsing the directory or loading the relevant domain skill.

## Non-Functional Priorities (in order)

When in tension, higher priorities win.

1. **Tunability** — Every magic number is a named constant. Changing game feel = changing a number, not rewriting logic.
2. **Inspectability** — Trace *why* something happened. Flat state, pure functions, causal event trails.
3. **Determinism** — Seeded PRNG everywhere. Same seed + same inputs = same outputs.
4. **Fail-soft** — The tick loop must never crash. Missing data → graceful fallback, never thrown exceptions.
5. **Narrative over mechanical perfection** — When mechanics and story diverge, lean toward the story.
6. **Additive over destructive changes** — Add new fields/functions; only refactor when old shape blocks progress.
7. **Performance budget, not premature optimization** — Profile before optimizing. Lean on the spotlight tier system.

## Testing

Cross-boundary testing rules, contract test patterns, pre-commit verification checklist, and anti-patterns are all in the **`testing-patterns` skill**. Load it when writing tests or before committing engine/HexMapV2 changes.

**First, classify the diff (THR-917).** Run:

```bash
git diff --name-only origin/main...HEAD | grep -vE '(\.md$|^Docs/|^Design/|^\.planning/|^src/data/ul-dashboard\.generated\.json$|^public/system-interface-map-reference\.html$)'
```

Or run **`npm run classify:diff`**, which computes the same verdict from the constants `ci.yml` is pinned to (THR-988).

**CLAUDE.md § Testing is authoritative for this predicate; the line above is a copy.** It no longer has to be matched by hand: `npm run check:predicate-copies` compiles every prose copy and fails when one classifies a fixture differently from the canonical predicate, and it runs in CI's `Docs gates` job — the one job a documentation PR runs. That gate exists because this exact copy was the second of three independent drifts (THR-955, THR-988). The two trailing exact paths are load-bearing, not clutter (THR-922): both are **generated from documentation but written outside the doc paths** — `src/data/ul-dashboard.generated.json` from the UL shards, `public/system-interface-map-reference.html` from `Docs/canon/interface-map.md`. Drop them and a UL-shard or canon-page edit regenerates a `src/` file, the diff classifies as code, and a pure documentation deliverable pays the full ~15-minute gate — which is the exact cost this classification exists to remove. Excluding the *artifact* cannot weaken detection, because a code source is its own path and stays in the filter.

Empty output means **docs-only**: owe `npm run check:generated-freshness`, `npm run lint:plan-doc`, and `npm run check:impediment-ids` — and nothing else. Do **not** run the test suite, typecheck, or build on a change with no code in it; CI skips the entire `Test · Typecheck · Build` job on exactly this predicate, and Vercel skips the build too. Any output means **code**, and the full gate below applies. If the diff turns out to contain a stray source file, re-classify rather than trusting an earlier answer.

**Code diffs — the full gate (do all of these):**
1. `npm test` — all tests pass
2. **Typecheck — do NOT run `npx tsc --noEmit`.** Root `tsconfig.json` sets `files: []`, so it exits 0 unconditionally and proves nothing (THR-686). CI's `Test · Typecheck · Build` is the authoritative gate; for local evidence run `npx tsc -b --force` and show zero *net-new* errors against the (heavily red) baseline.
3. `npx vite build` — production build succeeds (confirms Vercel will deploy)

## Viewport Contract (1920×1080)

The game fills exactly one viewport. **Nothing scrolls. Nothing renders below the fold.**

- **CSS enforcement:** `html, body, #root` have `height: 100dvh; overflow: hidden` in `index.css`. Never remove this.
- **Layout rule:** Every full-screen layout must use `h-screen flex flex-col overflow-hidden`. Child panels use `flex-1 overflow-y-auto` for internal scroll.
- **Preview verification:** Always run `preview_resize` to 1920×1080 (or the user's specified resolution) **before** taking screenshots. The default Playwright/preview viewport is not 1920×1080 — it can be any size.
- **WebGL/Three.js verification:** Playwright `preview_snapshot` and `preview_inspect` cannot see WebGL canvas content — they only see a blank `<canvas>` element. For visual verification of the hex map (HexMapV2) or any Three.js/WebGL content, use **Codex in Chrome** (`mcp__Claude_in_Chrome__*` tools): `tabs_context_mcp` → `navigate` → `computer` with `action: "screenshot"` or `action: "zoom"`. Playwright is still useful for console errors, network requests, and DOM-based UI around the canvas.
- **Modal/overlay rule:** Modals use `max-height: 85vh` (already in Modal primitive). Absolute-positioned overlays (InterventionConfirm, AgendaPicker) must use `inset: 0` within their parent, never exceed the parent's bounds.
- **Test for it:** If a component renders off-screen at 1920×1080, that's a bug — same severity as a broken interaction.

## Front-end reference — Modern Web Guidance

Chrome's [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance/get-started) (`.claude/skills/modern-web-guidance/`) is the default reference for HTML, CSS, client-side JavaScript, accessibility, performance, security and PWA work.

- Before writing or reviewing front-end code, run `npx modern-web-guidance@latest search "<task>"`, then `npx modern-web-guidance@latest retrieve "<guide-id>"`. Skip it for backend, scripts, CI and tooling.
- This project's Baseline target is **Baseline Widely available**.

## Design Governance

Every design proposal **must be architecturally compliant before the user ever sees it.** Steps 1–4 happen in a single internal pass — never present a non-compliant design. If an NFP conflict is structural (not just a missing constant), flag it as a trade-off for the user.

### Design workflow checklist

- [ ] **Draft** the system design
- [ ] **Audit** against all 7 NFPs, load-bearing decisions, and rejected approaches
- [ ] **Revise** — integrate remediations inline (not in a separate appendix)
- [ ] **Summarize** — NFP Compliance table at the end (PASS / PASS with note per priority)
- [ ] **Present** the finished, compliant design to the user

### Per-system required sections (inline, not appendix)

- [ ] **Constants table** — every tunable number named, with default and purpose (NFP #1)
- [ ] **Tracing** — trace types emitted, with TypeScript interface definitions (NFP #2)
- [ ] **PRNG callouts** — where seeded randomness is needed, at point of use (NFP #3)
- [ ] **Fail-soft table** — failure cases and fallback behavior (NFP #4)
- [ ] **UI/visibility phase** — player-facing display, event notifications (alerts/toasts/chronicle), debug inspection (DebugPanel), visual presence (HexMapV2 signifiers/overlays). No UI phase = incomplete design.
- [ ] **Wiring section** — for each module: orchestrator phase, UI component, GameState flow, traces, debug visibility, prose pipeline (`enrichProse()`?), player controls. Reference `Docs/plans/wiring-checklist.md`. Module only in test files = not integrated.

### Maintenance and review

- [ ] **Update `Docs/plans/wiring-checklist.md`** when adding orchestrator phases, modals, GameState fields, trace categories, or player controls
- [ ] **Backfill older plans** — if a plan in `Docs/plans/` lacks NFP compliance or wiring, add them before implementing from it

## Load-Bearing Architectural Decisions

Settled. Do not revisit.

- **Everything is a graph node/edge.** No separate relational tables.
- **Reaches and Spheres are orthogonal axes.** Reaches = what you do (activity categories). Spheres = what fuels it (cosmic energies). They combine freely — same Reach at different Sphere alignments produces different action flavors. Neither subsumes the other.
- **Ascendants use the same prerequisite system as agents.** Domain Capability tiers + sphere alignment checks apply equally. Ascendants are powerful former mortals, not a special-cased entity type. Power level is tunable, not structurally different.
- **No inventing node types without verification.** If a conversation references a node type that doesn't exist in the current graph schema, **stop and ask the human** before creating it. First confirm it isn't an existing node under a different name. Check `src/types/graph.ts` and the world-objects catalogue (`Docs/canon/world-objects.md` / `src/data/world-objects.ts`) for the canonical list.
- **New node types require full design before code.** If a genuinely new node type is confirmed, design it before implementing: define its category, required/optional properties, which edge types connect it to existing nodes, how it participates in the tick loop, and what traces it emits. No stub-it-and-figure-it-out-later.
- **Relationships between entities are graph edges, not property fields.** If two entities have a meaningful relationship (commands, owns, defends, trades with, etc.), model it as an edge type — never as a string ID field in a property bag. Properties are for data internal to a node (scores, statuses, flags). Before adding a new edge type, check `src/types/graph.ts` for existing edges that could serve the same purpose. Before encoding a relationship as a property, justify why graph traversal isn't needed — the default answer is "it is needed."
- **Agent position is a three-tier model: hex → location → sublocation.** An agent is always on exactly one tier via a single `located_at` edge pointing to the most specific node they occupy. The tiers nest: sublocation sits inside a location, location sits on a hex. Resolution upward: sublocation → `parentLocationId` → parent location → `hexCol`/`hexRow` → hex. All systems that need spatial reasoning must resolve to the hex level.
- **Encounter awareness is hex-granular.** If an agent can see a hex, they can see everything on it — every location, every sublocation, every encounter. Within-hex visibility is automatic (distance 0). Cross-hex visibility is computed as hex coordinate distance vs. per-reach awareness hops. The distance matrix between locations is NOT used for encounter awareness — use hex distance (`encounterAwareness.ts`). This means an agent at a sublocation sees all encounters across all locations and sublocations on their hex, plus encounters on hexes within their awareness range.
- **The world graph is mutated in place — never depend on graph object identity for change detection.** `WorldGraph` methods and direct `node.properties` writes modify internal state without changing the object reference. Any `useMemo`, selector, or cache that keys on `gameState.graph` identity will silently serve stale data. Use explicit version counters (`worldVersion` for UI selectors, `structuralCacheVersion` for structural caches such as the distance matrix and encounter cache) via exported `touchWorld()` / `touchStructure()` calls. Property mutations like `locationSubtype` changes in settlement promotion affect encounter scoring via the fallback in `getLocationType()` — versioning only works if every meaningful mutation participates, including property edits. Both tick phases and UI hooks (e.g. `useAgentInteraction`) must use the same touch API. `worldVersion` will bump nearly every tick during active simulation — that's intentional; memos gate paused/idle states, not per-tick skipping. `structuralCacheVersion` intentionally over-invalidates for v1 (a subtype change triggers distance matrix rebuild even though only encounter scoring changed); split into finer-grained versions only if profiling shows unnecessary rebuilds are costly.
- **Engine caches must be owned per session, not stored at module scope.** Module-level singletons (encounter cache, distance matrix, etc.) persist across game sessions if the page isn't fully reloaded. A lightweight `SimulationRuntime` owned by `useSimulation` should hold caches, version counters, and lazy rebuild logic, scoped to the current playthrough.
- **The distance matrix caps indexed locations at `MAX_DISTANCE_MATRIX_SIZE`.** Raised to 1200 in TB-088 — now covers all supported presets (`large` ~584, `epic` ~805). If location count ever exceeds 1200, systems that depend on distance matrix lookups must handle unlisted locations — a `console.warn` fires when the cap is reached.

## Rejected Approaches (do not reintroduce)

- ❌ Classical stats (STR/DEX/INT) — replaced by Domain Capability across Nine Reaches
- ❌ Fixed rival pantheon — replaced by generated rivals from World-Soul
- ❌ Old 5-force cosmology — replaced by Foundation + Creation Sphere model
- ❌ Pure template-based prose — replaced by hybrid layered engine
- ❌ Pure LLM-generated content — replaced by generated-within-constraints with player iteration
- ❌ Intervention wheel (AgentWheel) — replaced by ActionDrawer with context-filtered cards via Generalized Action Targeting
- ❌ Fixed action count / capped action slots — replaced by open-ended, data-driven template pool filtered per target context
- ❌ React Three Fiber (R3F) — use raw Three.js with canvas ref instead. Direct Three.js gives full control over InstancedMesh, render loop, and d3-zoom integration without R3F abstraction overhead.
- ❌ KayKit GLTF 3D models — replaced by flat hex grid with 2D signifier art composited per-hex
- ❌ V1 SVG hex map (HexMap.tsx, HexTile.tsx, AgentDots.tsx, MovementTrails.tsx) — deleted in Phase 8. Replaced by HexMapV2 (Three.js InstancedMesh).
- ❌ Location-hop awareness (distance matrix BFS between location nodes via `adjacent` edges) — replaced by hex-distance awareness. Location hops were inconsistent (sublocations invisible, same-hex vs cross-hex ambiguous, irregular graph topology). Hex distance is geometric, predictable, and sublocation-agnostic.

## Change Audit Trail

When modifying Obsidian vault notes:

- **In the document:** Dated inline note near the change (date, what, why — one line).
- **In the changelog:** Add a new file `Docs/changelog/YYYY-MM-DD-<slug>.md` (format: `| date | where | what changed | why |`; `Docs/changelog.md` is a frozen archive since 2026-10-24).

## Definition of Done

Work is not "done" until it is deployed and documented. Do all of these automatically — do not ask, do not stop at "ready to push?", just do it.

- [ ] **Commit** all changes — the closing commit's message body **must** include `Fixes THR-XX` (or `Closes`/`Resolves`) so the Linear auto-close workflow fires on push to `main`. Branch protection is active on `main` (THR-282 shipped 2026-04-30) — direct push is rejected; open a PR.
- [ ] **Push** the feature branch and open a PR via `gh pr create`; merge after CI is green (`Test · Typecheck · Build` is the required check).
- [ ] **Deploy** — Vercel auto-deploys from GitHub on push to `main`. Just ensure the merge succeeded.
- [ ] **Update docs** — three new per-ticket files: `Docs/status/YYYY-MM-DD-thr-XXXX.md`, `Docs/history/YYYY-MM-DD-thr-XXXX.md` (one-line `✅` entry), `Docs/changelog/YYYY-MM-DD-thr-XXXX.md` (rows). `Docs/project-status.md` is generated; `Docs/project-history.md` and `Docs/changelog.md` are frozen archives (2026-10-24). Add a completion comment to the Linear issue (the `Fixes THR-XX` keyword auto-closes it; the human-readable comment is still expected).
- [ ] **Verify wiring** — Check every new module against `Docs/plans/wiring-checklist.md`. Engine modules called from orchestrator, modals rendered in GameView JSX, GameState fields consumed by UI, traces emitted, player controls connected. Update the checklist if new surfaces added.
- [ ] **Log impediments** — Any blockers or workarounds → `Docs/impediments.md`. Load `impediment-reporter` skill for format. Mandatory — unlogged friction is invisible.
- [ ] **Close out** — The Linear state transition IS the closeout. Cowork hands off by moving to "Ready for Dev"/"Ready for Codex" with the coordination-block comment; executors land work with `Fixes THR-XX` and let the auto-close fire. No out-of-band notification of any kind.

**Where to find completed work history:** Linear issues in "Done" state (current), `.planning/BACKLOG_HISTORY.md` (pre-Linear history), `Docs/history/` (one-line entries, one file per ticket) and the frozen `Docs/project-history.md` (entries before 2026-10-24).

## Session Workflow

- [ ] Read this file for orientation
- [ ] **Check Linear for work** — query issues by state per the protocol in `Docs/plans/2026-04-13-linear-coordination-protocol.md`. CC: `list_issues state:"Ready for Dev" assignee:null`. Codex: `list_issues state:"Ready for Codex" assignee:null`. Both: `list_issues state:"In Dev" assignee:"me"` for resume.
- [ ] Read Obsidian `Index.md` via MCP → follow links to the relevant system
- [ ] Check Linear Projects (`list_projects`) for milestone context; `.planning/ROADMAP.md` for legacy overview
- [ ] Read relevant design doc in `Docs/plans/` before writing code
- [ ] **Upstream health check** — if the feature depends on upstream pipeline throughput, verify the pipeline is producing output before coding. A feature wired to a dead pipeline is wasted work.
- [ ] After completing work, follow the **Definition of Done** above

## Domain Skills

Context for specific problem types lives in on-demand skills. **Always load the `state-of-game-design` router first** — it is a thin orientation file (~3 KB) that routes you to the reference shard your task needs (`reference/cosmology.md` for content/cosmology, `reference/verbs-resolution.md` for engine, `reference/architectural-decisions.md` for plan/audit, `reference/deprecated.md` when proposing a pattern that might be rejected). Load only the shard(s) you need, not all four.

**For any prose, narrative, or content work** — choose the right prose skill: `prose-pipeline` for resolver architecture, `prose-content-systems` for encounter templates and day-to-day content, `prose-vignettes-and-enrichment` for enrichment placeholders and vignettes.

| Domain | Skill | When to load |
|--------|-------|-------------|
| **Foundational (load first — router)** | `state-of-game-design` | Always — before any other domain skill. Thin router (~3 KB); follow routing table to load the specific shard(s) you need. |
| Engine & code architecture | `engine-architecture` | Writing engine modules, tick loop work, tracing, resolution, PRNG |
| Frontend & UI | `frontend-ui` | Building components, styling, accessibility, layout at 1920–3440px. Loads `Docs/design-system/` |
| Prose — resolver architecture | `prose-pipeline` | Implementing new resolvers, modifying the prose pipeline, understanding graph-walking prose generation. Includes Threadbare aesthetic and authoring checklist. |
| Prose — content authoring | `prose-content-systems` | Adding encounter templates, narrative event prose, faction content, spell flavor, content tables. High-volume daily work. |
| Prose — dynamic systems | `prose-vignettes-and-enrichment` | Enrichment placeholders `{name}/{artifact}/{ally}`, vignette authoring, backstory strata, encounter history → prose. |
| Content systems & worldbuilding | `content-worldbuilding` | Content packages, graph data, constraint layers, world-model.json |
| Hex map — architecture | `hexmap-core` | Always before any HexMapV2 work. Coordinates, zoom, render layers, camera, Three.js color, performance, lessons learned. |
| Hex map — features | `hexmap-layers` | Building/modifying/testing/debugging signifiers, agents, fog, labels, click handlers, trails. Load alongside `hexmap-core`. |
| Hex map — quick reference | `hexmap-renderer` | Quick reference for settled renderer decisions and patterns. Lighter than `hexmap-core`. |
| Art direction & visual style | `art-direction` | Hex tiles, prompt construction, STYLE.md, Threadbare aesthetic |
| Blender → HexMap pipeline | `blender-to-hexmap` | Building 3D models in Blender MCP and importing GLB into HexMapV2. Palette, merge, bake rotation, export, Three.js wiring. |
| Creative fiction writing | `cw-*` (platform) | `cw-brainstorming` for story ideas, `cw-prose-writing` for narrative fiction drafts, `cw-official-docs` for lore wikis, `cw-story-critique` for review. Use *instead of* prose skills only for pure narrative fiction unrelated to the game engine. |
| Post-implementation docs | `gamedocumenter` | Obsidian/changelog/backlog updates after completing work |
| Image manipulation | `image-manipulation` | Geometric clipping, alpha masks, hex tile pipeline |
| QA sweeps | `qa-orchestrator` | Systematic UI/UX/frontend QA |
| Testing & contracts | `testing-patterns` | Writing tests for engine or HexMapV2 changes. Contract test patterns, dependency maps, anti-patterns, coverage gap reference. |
| Encounter tuning & analysis | `agent-analyser` | Analysing encounter log TSV exports for agent behavior, balance, variety, movement, capability growth, idle rates. Upload logs and ask for analysis. |
| **Impediment reporting (always active)** | `impediment-reporter` | **Every session, every agent.** Log blockers and workarounds to `Docs/impediments.md` as they occur. Part of Definition of Done. |
| Continuous improvement | `retrospective` | Review impediment log, analyze patterns, implement quick-fix improvements, backlog larger ones. Run with `/retrospective`. |

## Continuous Improvement

Two skills form a feedback loop:

1. **`impediment-reporter`** — Every agent logs friction as it happens → `Docs/impediments.md`
2. **`retrospective`** — Periodically analyze the log, implement quick wins, backlog bigger fixes → `Design/retros/`

Repetitive workflows → propose a skill. Use `skill-creator` to build and eval 
