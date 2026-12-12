---
name: testing-patterns
description: Ways tests in this repo have passed for the wrong reason, and how the shared test worker behaves. Load when writing or fixing tests, or when a test only passes alone or broke after an unrelated change.
---

# Tests that lie, and how to avoid writing one

The commands and CI rules are in `CLAUDE.md`. This page is the lessons.

## A check that cannot fail

The most common fault here: an assertion that "no bad rows were found" over a set that is silently empty. It passes when the feature works and when the feature is disconnected.

- First assert the set is not empty, then assert the property.
- See a new check go red once, by breaking the thing it guards, before you trust its green.
- Assert against the production export, never against a copy of the table written in the test file.
- Pin closed sets with `toEqual` on the real producer's output, so a new member fails loudly.

## A guard resting on luck

Asserting `count > 0` over whatever a simulated world happens to contain can rest on one or two lucky occurrences on one seed. Such guards went red on unrelated world changes and were read as regressions. If the baseline is one to three observations, build the thing deterministically in the test and assert the mechanism. Before a fixed-seed probe, confirm the entry point you chose really produces what you probe for.

## Binding to something the test did not plant

- Look a thing up by the id the test created, never by position (`[0]`) or by `find` on a shared set.
- When the test is about flow and not odds, pin the outcome with `setOutcomePin(templateId, band)` in `beforeEach` and `clearOutcomePin()` in `afterEach`. Do not lean on what a seed happens to roll.

## Mocks and hand-built state

- A test that mocks the neighbor module proves nothing about the boundary. Keep it for unit coverage and add a contract test that uses the real module on both sides.
- Build state with the factory (`initMovementState()` and its like), not by hand. A hand-built object keeps compiling when a required field is added and hides the bug.
- A test that an animation constant equals itself is not a timing test. Test that an engine tick produces a hop whose duration fits the tick interval.

## Most tests share a module registry

`vitest.config.ts` runs three projects. The largest, every node test that does not mock modules, runs with `isolate: false`: modules load once per worker, not once per file. `scripts/vitest-test-partition.ts` routes files by scanning them: a non-node `@vitest-environment` docblock goes to the dom project, any `vi.mock` or `vi.doMock` goes to the isolated node project.

- Module-scope state leaks between test files. If a test passes only alone, something outlives its session: that is the finding. Fix the cache (it belongs on `SimulationRuntime`), do not hide it in `beforeEach`.
- Adding `vi.mock` moves the file to the isolated project automatically. In the shared pool a mock would silently not apply and the test would pass for the wrong reason.
- `ISOLATED_PINS` in the partition module is the last resort, and each pin carries a comment naming the failure it works around.
