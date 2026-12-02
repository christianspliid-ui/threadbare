> **title:** Coherence census — does what a mortal does follow what they want? (THR-2278)
> **linear_issue:** THR-2278
> **author:** Claude Code
> **created:** 2026-12-02
> **three_pillars:** Engine N/A — an offline script that reads traces and the graph, changes no behaviour · Content N/A — no authored content · UI N/A — nothing a player sees

# Coherence census — THR-2278

*Pieces 2 to 4 of "wants with an aim and an end" each need a before and an after, so the one-off measurement becomes a script anyone can re-run.*

## Why this is load-bearing

A hand measurement on two 400-day worlds found that wants barely steer behaviour: choices matched the primary want 48% of the time against 41% by chance, and all 14 acts of revenge fell on someone other than the person sworn against. That script was thrown away. The repairs (THR-2279), the aim design (THR-2280) and the end design (THR-2281) are each judged by whether those numbers move, so the measurement has to be committed and repeatable.

## Substrate inventory

| Existing subsystem (inventory name) | Status | This plan |
|---|---|---|
| Ambitions & Undertakings | 🟢 ACTIVE | reads `pursues` edges and strategic projects; extends nothing |
| Encounters & Dilemmas | 🟢 ACTIVE | reads decision and scoring traces; extends nothing |

## Engine pillar

Engine: N/A — adds `scripts/coherence-census.ts` and one `package.json` line. No file under `src/` changes, which also keeps it clear of the concurrent engine work on `encounterScoring.ts`.

## Content pillar

Content: N/A — no authored content.

## UI pillar

UI: N/A — nothing a player sees. `Browser-verify exempt: offline script, no UI surface.`

## What it reports, per seed

| Reading | Source | Baseline (seed 42 / seed 99) |
|---|---|---|
| Alignment against chance | `engagement_decision` + `encounter_scoring` `selectedSurfaceAxes.reachPrimary` (template reach as fallback), primary `pursues` edge `reachAffinity` read at tick start | 48% vs 41% / 49% vs 42% |
| Lost on the short list | `decision_board_comparison` `boardTop` top five | 33% / 32% |
| Aim | grievance `pursues` edges × `strategicState.projects` (`ambitionId`, `startedTick`, `victimAgentId`) | 0 of 14 over both |
| Ends | resolved edges' completed milestone condition types, deed vs skill-or-trait; abandonments apart | none by culprit eliminated |
| Open wants | active `pursues` edges with no milestone | about 81% |
| Where minted wants land | `mintedByEventId` edges by holder `spotlightTier` | 21 of 122 / 15 of 101 |

The header of the script states each definition (what counts as a decision, how "chance" is computed, where the deed/skill line falls) so a later reader can re-draw it.

## Interface impact

None. It reads existing traces and graph state and writes nothing back, so `Docs/canon/interface-map.md` is unchanged.

## Fail-soft table

| Failure case | Fallback |
|---|---|
| Scoring trace missing or names another template | Read the template's own reach; count how often |
| Ambition template or milestone id not found | Tally under `unknown_milestone`; edge still counted |
| Share with an empty denominator | Print `n/a`, never divide by zero |

## Constants table

| Constant | Default | Purpose |
|---|---|---|
| `COHERENCE_DEFAULT_SEEDS` | `42, 99` | Seeds the baseline was taken on |
| `COHERENCE_DEFAULT_TICKS` | `400` | Run length of the baseline |
| `COHERENCE_SHORT_LIST_SIZE` | `5` | How far down the board counts as the short list |
| `SKILL_OR_TRAIT_CONDITION_TYPES` | four condition types | Where deed ends and skill-or-trait ends divide |

## New names

- `coherence-census` (new) — the script, with its `census:coherence` npm line

## Determinism and cost

No random calls of its own; the run is seeded by the engine, so two runs of one seed print identical numbers. The trace buffer is drained per tick (impediment #822). About 5 to 6 minutes per seed at 400 ticks. It is not a gate and not a CI job (pipeline-gate freeze).

## Wiring

N/A — a standalone script (checklist: `Docs/plans/wiring-checklist.md`). It reads the trace buffer and the world graph through existing accessors and is wired to nothing in the tick loop.

## Tracing

N/A — it emits no traces. It consumes `engagement_decision`, `encounter_scoring`, `decision_board_comparison` and reads `pursues` edges.

## Three-pillar check

- [x] Engine pillar present (or N/A with rationale)
- [x] Content pillar present (or N/A with rationale)
- [x] UI pillar present (or N/A with rationale)
- [x] Wiring section connects them (N/A, script only)

## Vision audit

- [x] This plan does not contradict any Vision premise
- [ ] If it does, the Vision edit is part of this ticket's scope

## Rulebook impact

- [x] This plan does not change a rule of play (turn structure, action verb, prerequisite, resource, encounter, clock, win/loss)
- [ ] If it does, `Docs/canon/rulebook.md` is updated in the same PR

## NFP-compliance table

| NFP | Verdict | Note |
|-----|---------|------|
| 1. Tunability | PASS | Named constants above |
| 2. Inspectability | PASS | Reads existing traces; per-type tallies printed |
| 3. Determinism | PASS | No PRNG of its own; same seed, same output |
| 4. Fail-soft | PASS | See table |
| 5. Narrative over mechanical perfection | N/A | Measurement only |
| 6. Additive over destructive | PASS | One new file, one new line |
| 7. Performance budget | N/A | Offline |

## Done when

- [ ] `npm run census:coherence` takes `--seeds`, `--ticks`, `--map`, `--json` and prints the six readings
- [ ] Two runs of one seed print identical numbers
- [ ] Baseline on seeds 42 and 99 at 400 ticks pasted in the completion comment
- [ ] Gate verdict block green; `Fixes THR-2278` on its own line

## Coordination block

**Suggested model:** `sonnet` — a script over existing traces.

**Parallel-safe with:** THR-2279 — adds one script and one package.json line, no engine file.

**Mutex with:** none.

**Files to touch:**
- Create: `scripts/coherence-census.ts`
- Edit: `package.json` (one `census:coherence` line)

## Notes for the executor

- Do not wire this in as a gate or a CI job (pipeline-gate freeze). Stay out of engine files.

## Forked-audit verdicts

Not run — a measurement script with no engine, content or UI surface.
