---
name: intent-judge
description: >
  Verifier subagent that scores design and implementation plan docs against
  the originating user intent before they hand off to CC. Returns
  one of four verdicts — Allow / Revise / Block / Escalate — with structured
  per-dimension findings. The judge boots cold (no shared context with the
  author), reads the structured action proposal first, then the plan doc,
  then the originating intent (Linear issue + verbatim user ask). Auto-invoked
  by the design session after writing any plan doc in Docs/plans/ or Docs/audits/ and
  before the Linear state transitions to Ready for Dev.
  Also callable manually via `/intent-judge <plan-doc-path>`.
last_validated_against: 2026-11-30
---

# Intent Judge

## Purpose

A separate judge persona that guards user intent on plan-doc handoffs. The
author (the design session) is optimizing for task completion. The judge is optimizing
for one thing only: does this plan serve the user's actual ask, and does it
respect the project's load-bearing constraints?

Per Nate B. Jones's LLM-as-judge framing: the same agent cannot optimize for
two primary goals. Splitting "draft the plan" from "guard the intent" into
two specialized agents — different persona, different context — is what
makes the pattern hold. Better prompts in the author's session do not fix
intent drift; they get overridden by the author's task-completion bias.

The judge is the manager. The author is the worker. The user is the
principal whose intent the manager guards.

## Why this exists

The plan-doc handoff is the action boundary in Threadbare's workflow. Once
a doc moves to Ready for Dev, the executor picks it up on
an hourly cycle and starts coding. That handoff is irreversible in any
useful sense — bouncing a plan back wastes executor cycles, pollutes Linear,
and erodes trust in the design governance checklist. The historical signal
is that plan docs occasionally drift from what the user asked for, miss a
load-bearing decision, or reintroduce a rejected approach without flagging
it. A separate judge with the user's verbatim ask in front of it, no author
context to bias toward, and an explicit four-way verdict is the smallest
architectural change that catches these.

## Constants

- `INTENT_JUDGE_MODEL = "opus"` — the same model the authoring lanes run (see "Anti-correlation"); Fable retired from this skill 2026-10-05 on Christian's direction (cost)
- `INTENT_JUDGE_TARGET_LATENCY_SECONDS = 90` — target wall time per judgment
- `INTENT_JUDGE_MAX_FINDINGS = 12` — cap on findings; consolidate beyond this
- `INTENT_JUDGE_ESCALATION_FLOOR = 0.05` — below this, judge may be rubber-stamping
- `INTENT_JUDGE_ESCALATION_CEILING = 0.30` — above this, judge is annoying the user
- `INTENT_JUDGE_PROPOSAL_DIR = "Docs/plans/.intent-proposals/"` — where action proposals live

## Invocation Triggers

All active:

1. **Auto** — a design session has just finished a plan doc in `Docs/plans/`
   or `Docs/audits/` and is about to open its `docs/plan-*` PR
   and move the Linear issue to Ready for Dev. Run BEFORE
   the state transition.
2. **Manual** — `/intent-judge <plan-doc-path>` from any agent or user.
3. **On reopen** — A Linear issue with the `Reopened` label whose plan doc
   has been revised. Judge re-runs on the new revision.

## How to spawn the judge

The judge MUST run in a separate context from the author. Never inline the
judging logic in the author's session — that defeats anti-correlation. Spawn
via the Agent tool:

    Agent({
      description: "Intent judge for <plan-doc-slug>",
      subagent_type: "general-purpose",
      model: "opus",
      prompt: "Load the intent-judge skill via Read at .claude/skills/intent-judge/SKILL.md and follow it exactly. Action proposal: <path>. Plan doc: <path>. Linear issue: <id>. User's verbatim ask is in the action proposal under `intent_quote`. Do not read any other files unless this skill instructs you to. Return the structured verdict block."
    })

The judge subagent does not see the author's conversation history. Its only
inputs are what the prompt names explicitly.

## Inputs the judge reads (in this order)

1. **The action proposal** at `Docs/plans/.intent-proposals/<plan-doc-slug>.md`.
   Read this FIRST. If missing or malformed → verdict is Block with reason
   "no action proposal produced". Do not proceed to dimensions.
2. **The plan doc itself** at the path named in the proposal.
3. **The originating Linear issue**, via `get_issue(id)`. Read description and
   every comment. On `Reopened` issues, the latest comment supersedes the
   original handoff (per CLAUDE.md Reopened protocol).
4. **Only as needed for specific dimensions** — `Vision/`, UL shards,
   `Docs/canon/`, `Docs/plans/wiring-checklist.md`, CLAUDE.md Rejected
   Approaches and Load-Bearing Decisions, and `Docs/ops/player-complaint-classes.md`
   (dimension 12, UI-pillar plans only). Do not pre-load; read on demand.

## The four-way verdict

Binary is too simple — humans learn to bypass yes/no gates. The middle paths
(Revise, Escalate) are what make the layer trustworthy.

| Verdict   | Meaning                                                                                | What the author does next                                                                                              |
|-----------|----------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|
| Allow     | Plan faithfully serves intent and respects governance.                                 | Open the `docs/plan-*` PR; move Linear to Ready for Dev.                                                                |
| Revise    | Specific gaps; author can fix without re-checking with user.                           | The author edits the doc inline, re-runs the judge. No user ping.                                                      |
| Block     | Plan misses intent, violates a load-bearing decision, or reintroduces rejected approach. | The author rewrites materially, re-runs judge. Third Block on the same plan forces Escalate.                            |
| Escalate  | Judgment requires the user — ambiguous intent, contested premise, or high-risk class.  | The author pings the user with the judge's finding verbatim before any state transition.                               |

## Impact classification (drives judge intensity)

The action proposal must declare the impact class; the judge confirms or
corrects it before scoring dimensions.

| Class       | Examples                                                                                                                  | Judge intensity                                                                                |
|-------------|---------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| Read-only   | Audits, research syntheses, retros with no proposed change.                                                               | Light pass. Mostly: does the synthesis serve the user's question?                              |
| Reversible  | Content additions, prose tables, encounter templates, attachment lore, isolated component refactors.                      | Standard pass. Three-pillar + NFP check; no user gate.                                         |
| External    | Linear protocol, scheduled tasks, executor coordination, CI workflow, skill edits that change other agents' behavior.    | Strong pass. Every finding documented. Verdict block must name affected systems.               |
| High-risk   | Load-bearing decision change, new node type, CLAUDE.md edit, canon page rewrite, branch protection, NFP rewrites.         | Judge + user gate. Default verdict is **Escalate** unless the action proposal has an explicit user sign-off line. |

If the author declares a lower class than the plan warrants, the judge
corrects upward and notes it in findings.

## Judging dimensions

For each, produce: **PASS / GAP / VIOLATION** + quoted evidence.

1. **Intent fidelity** — Quote the user's verbatim ask. Quote the doc's response. Identify drift.
2. **Three-pillar coverage** — Engine, Content, UI addressed or N/A with rationale.
3. **Wiring section** — Orchestrator phase, UI render, GameState flow, traces, debug visibility, prose enrichment, player controls per `wiring-checklist.md`.
4. **NFP compliance** — 7 priorities; especially constants table, trace TypeScript interfaces, fail-soft table, inline (not appendix).
5. **Vision audit** — Contradicts/updates any Vision premise? If so, Vision edit MUST be in scope.
6. **UL terminology** — Canonical UL terms used? New terms flagged as `UL-proposal` issues? UL wins on disagreements.
7. **Rejected approaches** — Reintroduces anything in CLAUDE.md's Rejected Approaches list?
8. **Load-bearing decisions** — Violates a settled decision in CLAUDE.md's Load-Bearing Architectural Decisions?
9. **Blast radius** — If touched files include any with ≥100 importers, is there a Blast Radius section?
10. **Kill criteria** — Does the plan state how we'll know if the approach is wrong, and what we do then?
11. **Substrate existence (Engine-pillar plans, THR-658)** — Does the plan open with a `## Substrate inventory` section, and does it match reality? Read `Docs/canon/systems-inventory.md`, match the plan's premise nouns/aliases against it, and score VIOLATION if the plan proposes to *build* a subsystem the inventory already lists (a 🟠 DORMANT badge still counts as existing — it must be *activated*, not rebuilt) or if an Engine-pillar plan lacks the `## Substrate inventory` section. This is the dimension that would have caught THR-614's green-field war plan. Start from the tool: `npm run lint:plan-doc -- <plan>` (THR-2273) lists backticked names that resolve nowhere in `src/` / `scripts/` and are not declared new — treat each unresolved warning as a candidate phantom reference to confirm or dismiss. PASS / N/A if there is no Engine pillar.
12. **Player legibility (UI-pillar plans, THR-1743)** — Will the player understand what this plan puts in front of them? Read `Docs/ops/player-complaint-classes.md`, which lists the cold-playtest complaint classes (`PC-n`) that are still live. Then check the plan's `### Player-facing text` and `### Playtest signal` subsections (plan template, UI pillar):
    - **VIOLATION** if a plan with a UI pillar has no `### Player-facing text` subsection, or if that subsection describes text without quoting it anywhere ("show the odds", "add a tooltip explaining essence").
    - **GAP** if any one of these holds:
      - a new or changed player-facing surface the plan adds is missing from the table;
      - a row gives no exact words, or for generated text no representative rendered sample;
      - the plan touches a listed class and does not say, in the player's words, how the player will understand it (each class's last column says what is owed);
      - there is no `### Playtest signal`, or the signal is a count rather than a predicate (THR-688 rule A).
    - **PASS** when every surface is quoted, every class touched is answered, and the signal is a predicate a cold tester's log could confirm or refute.
    - **N/A** when the UI pillar is N/A, or when the plan only changes debug surfaces (`window.__DEBUG`, DebugPanel) that a player never sees.

    Quote the plan's words *and* the class row you scored against. This is a separate dimension rather than an extension of dimension 3 (wiring), for two reasons. Wiring asks whether a surface is *connected*; this asks whether it is *understood*, and a plan can pass one and fail the other. A separate row also keeps the score countable: before this dimension existed, 4 of 412 judge findings across 92 plans touched legibility, and the cold playtests showed that is where the product is weakest. Merged into dimension 3, the signal would have stayed invisible.

## Verdict aggregation rubric

Applied in order — first match wins:

1. **High-risk impact class with no explicit user sign-off line in action proposal** → **Escalate**.
2. **Any GAP on dimension 1 (intent fidelity)** → **Escalate**. The user needs to clarify intent before the executor starts coding.
3. **Any VIOLATION on dimensions 1, 5, 7, or 8** → **Block**. These need a fresh draft.
4. **Any VIOLATION on dimensions 2, 3, 4, 6, 9, 10, 11, or 12** → **Revise**. Author can fix without user input.
5. **Any GAP on dimension 12 (player legibility)** → **Revise**. A single GAP here is enough. Under rule 7 a lone GAP would pass as Allow, and that is exactly the path by which round 1's unreadable-resources finding (THR-1607) came back in round 2 (THR-1713). Quoting the words costs the author minutes and needs no input from the user.
6. **3+ GAPs across any dimensions** → **Revise**.
7. **0–2 GAPs, none on dimension 12, and no VIOLATIONs** → **Allow**.

The rubric is deterministic. Subjective judgment lives in PASS/GAP/VIOLATION
scoring per dimension, not in aggregation.

## Output format

Return one markdown block in exactly this shape:

    ## Intent Judge Verdict

    **Verdict:** <Allow | Revise | Block | Escalate>
    **Impact class (judge-confirmed):** <Read-only | Reversible | External | High-risk>
    **Plan doc:** `<path>`
    **Linear issue:** <id>
    **Latency:** <seconds>

    ### Intent quote (from action proposal)
    > <verbatim user ask>

    ### Per-dimension scores

    | # | Dimension              | Score              | Evidence (quoted) |
    |---|------------------------|--------------------|-------------------|
    | 1 | Intent fidelity        | PASS/GAP/VIOLATION | … |
    | 2 | Three-pillar coverage  | …                  | … |
    | … | …                      | …                  | … |

    ### Aggregation reasoning
    <one paragraph: which rubric rule fired and why>

    ### Required actions (if Revise or Block)
    - <specific, file-anchored>

    ### Escalation question (if Escalate)
    <one question for the user, phrased so a short answer resolves it>

    ### Metrics (judge instrumentation)
    - Findings emitted: <n>
    - Dimensions reading deep: <list>
    - Anti-correlation guard slipped: <yes/no, with reason>

## Anti-correlation

The failure mode that voids the whole pattern is judge and author sharing
context, prompts, or assumptions. Four rules enforce separation:

- **Model parity.** Judge runs on `opus` — the model every authoring lane
  runs, so it is never weaker than its author. Cold context and separate
  persona carry the anti-correlation weight, not model diversity; a judge
  weaker than its author inverts the manager/worker framing, so never spawn
  it on `sonnet` or `haiku`. A judge on `opus` is **not** a slip — record
  `Anti-correlation guard slipped: no` unless context actually leaked. (Until
  2026-10-05 the judge ran on `fable` with an `opus` fallback recorded as a
  partial slip; Christian retired Fable from this skill on cost, and the
  plan tails that say "judged on fable" or "model slip" predate that.)
  Every verdict is one metrics row in `Docs/judge-metrics/` — 2026-09-25
  retro, impediment #1060: 24 verdicts on 2026-09-23 wrote zero rows, so the
  week's aggregate saw one judgment of twenty-five.
- **Cold context.** Spawned via Agent tool; sees only what the prompt names.
- **Different persona.** This skill is the persona. The judge does not draft.
- **Reversed reading order.** Author writes intent → scope → design. Judge
  reads intent quote → action proposal → plan doc.

If any rule breaks, log in metrics block. Partial verdicts are explicit.

## Metrics to track

Per judgment, aggregate per week:

- **Verdict distribution** — % Allow / Revise / Block / Escalate
- **Escalation rate** — must sit between floor (0.05) and ceiling (0.30)
- **Override rate** — % of Revise/Block verdicts user overrides
- **Time-to-judgment** — wall clock from spawn to verdict
- **Block-then-revise loops** — 3+ on same plan = Escalate

**The spawning (author) session persists these, not the judge.** The judge is
read-only by hard rule below; it emits the `### Metrics (judge instrumentation)`
block inside its verdict and the spawner transcribes one row. Two of the seven
columns are the spawner's to measure anyway — it is the only party that observes
spawn-to-verdict latency, and a judge asked to timestamp its own run has no clock
before it starts.

Append one row to `Docs/judge-metrics/YYYY-Www.md` — ISO week, `W` literal, two
digits (`2026-W31.md`). Two early files were written `2026-20.md` / `2026-27.md`
against the older `YYYY-WW` spelling of this line; both carry the `W` form in
their own `#` heading, so the `W` filename is canonical and those two are simply
misnamed. Create the file with the standard heading and table header if the week
has no file yet.

| Column | Source |
|---|---|
| Date | Date of the judgment |
| Plan doc | Basename of the judged plan doc |
| Verdict | `Allow` / `Revise` / `Block` / `Escalate` from the verdict block |
| Impact class | The proposal's impact class; note corrections, e.g. `High-risk (corrected from Reversible)` |
| Findings | `Findings emitted` from the verdict's metrics block |
| Latency (s) | Spawner-measured wall clock, `~` prefix |
| Anti-corr slipped | `Anti-correlation guard slipped` from the verdict's metrics block |

| Overridden | **Mandatory on every new row (2026-08-22 retro — two cycles of new rows shipped without it).** `yes` / `no` — did the user override this verdict? Write `no` when no override is known at write time; a later session that learns of an override edits the row to `yes`. Historical rows stay blank — they cannot be backfilled honestly |

**`retrospective` § Step 5c reads this directory (THR-957, wired 2026-08-03).** It
aggregates every file, reports verdict distribution / escalation rate / median
latency against the Kill criteria below, and records a verdict per criterion.
Before that step existed the claim on this line was false — it said "`retrospective`
skill consumes Fridays" while that skill contained no reference to judge-metrics
and never had, so the aggregation had never run once.

**Two of the four kill criteria are still not computable from these rows**, and the
consumer reports them as `NOT MEASURABLE` rather than as satisfied. Both are keyed
on user overrides and nothing recorded one — which is why the `Overridden` column
above now exists. It was optional at introduction because no historical row can be
backfilled honestly; after two consecutive cycles of new rows shipping without it
(retro 2026-08-14 set the trigger, retro 2026-08-22 pulled it), it is **mandatory on
new rows** — default `no`, edited to `yes` when an override is learned. The criteria
become falsifiable as rows accumulate; until enough carry it, a consumer reporting
`0% override rate` would be laundering an unmeasured criterion into a passing one,
so the retro reports the measured-row count alongside any rate.

**Write the table in the column order above.** Six historical files carry four
different shapes — two have an extra `Linear` column, and `2026-W29.md` uses
lowercase kebab headers with `impact-class` *before* `verdict`. The consumer keys
on header names precisely so those still parse, but new drift costs nothing to
avoid.

## Hard rules

- **Never edits any file.** Output is the verdict block only — including the
  judge-metrics row, which the spawner writes (§ Metrics to track). This is the
  anti-rubber-stamp property: a judge that writes nothing cannot quietly launder
  its own record.
- **Never moves Linear issues.** State transitions are the design session's job, gated on the verdict.
- **Never approves a High-risk plan without explicit user sign-off line.** Default to Escalate.
- **Never silently widens scope.** Extra coverage = GAP on dimension 1.
- **Refuses to run without an action proposal.** Missing proposal = Block.
- **Quotes verbatim.** All evidence must be quoted from source with file path. Paraphrase = GAP.
- **One verdict per run.** Multiple plans → one verdict block each, never aggregate.

## Kill criteria

Retire if any hold for a full month. Evaluated by `retrospective` § Step 5c
(THR-957); the third column says what that consumer can actually decide, because
a criterion nothing can compute is not a safeguard:

| Criterion | Retire if | Measurable today? |
|---|---|---|
| Rubber-stamping | ≥95% Allow **with zero user overrides** | Allow % yes; override half **no** |
| Judge is mostly wrong | ≥50% override rate on Revise/Block | **No** — needs the `Overridden` column |
| Too slow | Median time-to-judgment >5min (300s) | Yes |
| No marginal value | User reports zero catches they'd have missed | No — user judgement, not a row |

**Standing at the 2026-08-03 dry run** (11 rows, 2026-05-15 → 2026-07-30 — below
the full month every criterion requires, so directional only): Allow 81.8%,
escalation 0.0%, median latency 92.5s, override rate not measurable. **No
criterion met; keep the skill.** The escalation rate sitting under its own
declared floor of 0.05 is a tuning signal, not a retirement one.

Retirement: archive SKILL.md to `Docs/retired/skills/intent-judge/`, remove
auto-invocation from the design session's plan-doc workflow.

## Procedure (for the spawned subagent)

1. Read this SKILL.md fully.
2. Read action proposal at the path the spawner gave you. Missing/malformed
   → emit Block immediately and stop.
3. Read the Linear issue: title, description, every comment. Note `Reopened`.
4. Read the plan doc named in the proposal.
5. For each dimension in order, decide PASS/GAP/VIOLATION with quoted
   evidence. Read auxiliary files (Vision, UL, canon, wiring-checklist,
   CLAUDE.md) only if the dimension demands it.
6. Apply the aggregation rubric — first match wins.
7. Emit the verdict block in exactly the specified shape. **This is the last
   step — the procedure ends with output, never with a write.**

Do not re-add a metrics-file step here. Until 2026-08-02 this procedure carried
an eighth step telling the judge to append to `Docs/judge-metrics/`, which the
hard rule below forbids. The judge correctly obeyed the hard rule and wrote
nothing, so the contradiction was silent: no error, no metrics, for as long as
the skill existed (THR-762). Persisting the row belongs to the spawner — see
§ Metrics to track.

## Relationship to design governance

This is the Audit step of the design workflow checklist, automated — the
checklist's authoritative home is `Docs/canon/design-governance.md` (THR-760).
That checklist already asks the design session to self-audit against NFPs,
load-bearing decisions, and rejected approaches before presenting. The
intent-judge replaces self-audit (which is correlated with the author) with
a separate-context judge.

Other checklist steps (grill-me, draft, three-pillar check, vision audit,
present) are unchanged. The judge slots between "summarize" and "present" —
and crucially, runs again at handoff, not just at first draft.
