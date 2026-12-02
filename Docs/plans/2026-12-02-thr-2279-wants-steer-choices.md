> **title:** Wants steer choices — three repairs (THR-2279)
> **linear_issue:** THR-2279
> **author:** Claude Code
> **created:** 2026-12-02
> **three_pillars:** Engine done · Content N/A — no authored content · UI N/A — no new surface; the motive receipt reads the same fields

# Wants steer choices — THR-2279

*Piece 2 of "wants with an aim and an end": three repairs to existing scoring so a mortal's want weighs the way it was meant to, before pieces 3 and 4 add an aim and an end.*

## Why this is load-bearing

The coherence census (THR-2278) found wants barely steer: choices matched the primary want 48% of the time against 41% by chance, and 0 of 14 revenge undertakings struck the culprit. Three rules in existing code blunt the want. A finished want keeps pulling, a side want pulls as hard as the main one, and the revenge path is never licensed against the one person it is about. Pieces 3 and 4 (THR-2280, THR-2281) are measured on top of these, so the repairs land first.

## Substrate inventory

| Existing subsystem (inventory name) | Status | This plan |
|---|---|---|
| Ambitions & Undertakings | 🟢 ACTIVE | extends — `pursues` edge status/priority now read by the encounter boost; grievance culprit read by the board |
| Encounters & Dilemmas (encounter scoring) | 🟢 ACTIVE | extends — `getAmbitionBoostForEntry` scales by priority and affinity |
| Destroy motive gate (`undertakingMotive.ts`) | 🟢 ACTIVE | extends — an active grievance licenses `grudge` toward its culprit; the culprit is the preferred owner |
| Unified decision board | 🟢 ACTIVE | extends — one named multiplier for a candidate aimed at the grievance's culprit |
| `ambitionBoost.ts` (unified-action selection) | 🟢 ACTIVE | extends — holds the one priority × affinity rule both paths read |

## Engine pillar

### Systems design

**Repair 1 — a finished want stops pulling.** `agentPursuesReach` and the encounter boost read only `pursues` edges with `status: 'active'`. The curator attention reader (`phaseAttention.ts`) shares the predicate, so it inherits the fix.

**Repair 2 — the main want outweighs the side want.** One rule, in `ambitionBoost.ts`: `ambitionReachPull(ambitions, reach) = Σ weight(priority) × reachAffinity[reach]` over active ambitions, with the existing `PRIMARY_AMBITION_WEIGHT` (0.6) and `SECONDARY_AMBITION_WEIGHT` (0.2). `computeAmbitionBoost` (unified-action selection) becomes that function on the candidate's domain, unchanged in value. The encounter path pays `AMBITION_REACH_BOOST × pull / AMBITION_FULL_PULL`, where `AMBITION_FULL_PULL = PRIMARY_AMBITION_WEIGHT` (a primary want at affinity 1.0 pays the old flat 0.5). A primary want at 0.8 pays 0.40; a secondary at 0.2 pays 0.03.

**Repair 3 — revenge strikes the culprit first.** Root cause found while planning: an active grievance writes no `hostile_to` toward its culprit (`writeGrudge` runs only when the vendetta cools), so the motive gate refused the culprit's holdings unless an older quarrel happened to exist. Three edits:

1. `holdsMotive(…, 'grudge')` is also true when the actor holds an active grievance `pursues` edge whose `culpritAgentId` is the owner. A vendetta is the plainest injury there is; no new motive kind.
2. `evaluateMotiveGate` takes an optional preferred owner and tests it first, so a target held by several owners names the culprit as `victimAgentId`.
3. Candidate generation, walking a grievance ambition with a culprit, stable-sorts targets culprit-held first (the `preferOwnedTarget` idiom), so the per-template cap keeps them; for object cells the culprit's holdings also ride ahead of the nearest-objects scan cap, the way a held lead's ruin does (THR-1663), so a culprit elsewhere is still reachable (review finding).
4. The board multiplies a candidate's temperament by `GRIEVANCE_CULPRIT_AIM_WEIGHT` when its `victimAgentId` is the culprit of the grievance it would pursue, and records `aimedAtCulprit: true` on the entry.
5. Added during implementation: the multiplier alone did not order the grievance's own candidates (a different cell's EVT can be several times larger). So, within one grievance, a candidate aimed at someone else scores at most `GRIEVANCE_OTHER_QUARREL_SHARE` of the best culprit-aimed one (`cappedBelowCulprit: true` on the entry), and an exact tie breaks toward the culprit. The cap ignores a culprit row the board refused, and compares scores before the god's Crossroads lean, re-applying it after (review findings). Encounters and other ambitions are untouched; other quarrels stay on the board and win whenever the culprit offers nothing.

### Graph nodes / edges

None new. Reads `pursues` (`status`, `priority`, `grievance`, `culpritAgentId`) and the existing claim edges.

### Tick phases

Agent decision phase only (encounter scoring, strategic candidate generation, unified board). Curator attention reads the shared predicate.

### Resolution logic

As above. No new probability.

### PRNG callouts

None. No new random calls; target ordering is a stable sort.

## Content pillar

Content: N/A — no authored content.

## UI pillar

UI: N/A — no new surface. `Browser-verify exempt: engine scoring only; the motive receipt reads the same trace fields.`

## Wiring

No new module (checklist: `Docs/plans/wiring-checklist.md`). The board entry gains one optional field. No cross-system read or write changes owner, so `interface-map.md` is unchanged.

## Constants table

| Constant | Default | Purpose |
|---|---|---|
| `AMBITION_REACH_BOOST` | 0.5 (unchanged) | Encounter boost at full pull |
| `AMBITION_FULL_PULL` | `PRIMARY_AMBITION_WEIGHT` | The pull that pays the full boost |
| `PRIMARY_AMBITION_WEIGHT` / `SECONDARY_AMBITION_WEIGHT` | 0.6 / 0.2 (unchanged) | Priority weights, now the one rule |
| `GRIEVANCE_CULPRIT_AIM_WEIGHT` | 2.0 | Board temperament multiplier for a culprit-aimed candidate |
| `GRIEVANCE_OTHER_QUARREL_SHARE` | 0.9 | Ceiling on another quarrel under the same grievance, as a share of the culprit's best |

## Interface impact

None in `Docs/canon/interface-map.md`: no system gains a new read or write of another's state. The board already read the grievance edge (heat); it now also reads the edge's `culpritAgentId`. The motive gate already read `pursues` (contested ambition); it now also reads the grievance fields on it.

## Tracing

No new category. The encounter scoring trace's `ambitionBoost` carries the scaled value; the board trace's `boardTop` rows gain two optional flags:

```ts
// DecisionBoardComparisonTrace.boardTop[i]
aimedAtCulprit?: true;      // GRIEVANCE_CULPRIT_AIM_WEIGHT already in temperamentWeight
cappedBelowCulprit?: true;  // score held to GRIEVANCE_OTHER_QUARREL_SHARE of the culprit's best
```

## Fail-soft table

| Failure case | Fallback |
|---|---|
| `pursues` edge with no `status` or `priority` | No status → not active (no pull); no priority → secondary |
| Ambition node without `reachAffinity` | Pull 0 |
| Culprit missing or dead | No preference; ordinary quarrels as before |
| Grievance read throws | Caught; gate and board behave as before |

## New names

- `ambitionReachPull` (new, `ambitionBoost.ts`)
- three constants: the full-pull reference, the culprit aim weight and the other-quarrel share (Constants table)
- `BoardEntry.aimedAtCulprit`, `BoardEntry.cappedBelowCulprit` (new optional fields)

## Blast Radius

Every deciding mortal's encounter ranking moves (side wants pull less, finished wants stop). Avengers' boards change. Fixed-seed output changes by design; the census is the before/after bar.

## Three-pillar check

- [x] Engine pillar present
- [x] Content pillar N/A with rationale
- [x] UI pillar N/A with rationale
- [x] Wiring section present

## Vision audit

- [x] This plan does not contradict any Vision premise
- [ ] If it does, the Vision edit is part of this ticket's scope

## Rulebook impact

- [x] This plan does not change a rule of play
- [ ] If it does, `Docs/canon/rulebook.md` is updated in the same PR

## NFP-compliance table

| NFP | Verdict | Note |
|-----|---------|------|
| 1. Tunability | PASS | Every number a named constant |
| 2. Inspectability | PASS | `aimedAtCulprit` on the board entry; scaled boost in the trace |
| 3. Determinism | PASS | No RNG; stable sort |
| 4. Fail-soft | PASS | See table |
| 5. Narrative over mechanical perfection | PASS | Revenge now aims at the person it is about |
| 6. Additive over destructive | PASS | Optional params and fields; one rule kept |
| 7. Performance budget | PASS | One extra edge read per gated owner and per board candidate |

## Done when

- [ ] A mortal whose only `pursues` edges are completed or abandoned gets no ambition boost (unit test)
- [ ] Primary's strongest reach outscores secondary's weakest reach (unit test); all numbers named
- [ ] A grievance with a living culprit who holds an eligible object: the top-ranked candidate for that ambition targets the culprit (unit test)
- [ ] `census:coherence` on seeds 42 and 99: aim above 0 of 14, alignment not below baseline
- [ ] Gate verdict green; `Fixes THR-2279` on its own line

## Coordination block

**Suggested model:** `opus` — small edits in wide-blast scoring code.

**Parallel-safe with:** THR-2278 — script only.

**Mutex with:** THR-2277 — merged before this started, so no conflict remains.

**Files to touch:** `src/engine/encounterScoring.ts`, `src/engine/ambitionBoost.ts`, `src/engine/undertakingMotive.ts`, `src/engine/strategicActionCandidates.ts`, `src/engine/decisionBoard.ts`, `src/data/agent-behavior-constants.ts`, `src/data/grievance-constants.ts`, `src/engine/agentSelection.ts`, `src/engine/phaseAgentDecision.ts`, `src/types/trace.ts`, tests.

## Notes for the executor

- Fixed-seed output changes by design; the census before/after is the bar, not identical output.
- Keep the census script out of this PR (it lands with THR-2278).

## Forked-audit verdicts

Not run — three repairs of existing rules, approved in chat as part of the proposal.
