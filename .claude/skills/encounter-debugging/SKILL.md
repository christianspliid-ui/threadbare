---
name: encounter-debugging
description: Checklists for when a mortal is idle, picks an odd encounter, an encounter does not appear, or an outcome looks wrong. Load when debugging encounter selection or resolution.
---

# Debugging encounters and mortals

Read constants and formulas from the code, not from here; they are tuned often. Start points: `src/data/encounter-content.ts` and the encounter modules in `src/engine/`. Decisions emit traces, so read the trace before reasoning.

## Tools

Headless: `npm run cli -- --seed 42 --map medium`, then

```
encounters [agent]     encounter state and cooldowns
agent <name>           capabilities, traits, attachments
traces [N]             recent decisions
eval <expr>            JavaScript with `state` in scope
spawn encounter <agent|@hero> <encounterId>
tick 30                advance
```

Browser console (full list in `src/debug-bridge.d.ts`): `inspectEncounterPipeline()`, `getHealthReport()`, `spawnEncounter(name, id)`, `listActions(name)`, `gotoAgent(name)`, `getMotiveReceipt(name)`, all on `window.__DEBUG`.

## A mortal is idle

1. Occupied? Look for `occupiedUntilTick` or an active `encounterProgress`.
2. Is there anything in range? Awareness is by hex distance and grows with the mortal's best reach (`computeAwarenessHops`). Low capability means a small radius.
3. Cooldowns from encounters just finished or abandoned.
4. Best score under `IDLE_SCORE_THRESHOLD` means idle.
5. Does the location's subtype have templates at all? A settlement that was promoted changed subtype.

## A mortal picks the wrong encounter

Compare the score breakdowns in the trace. The usual causes: values that do not match the encounter's motivation, familiarity from repeats, travel distance beating quality, sphere resonance of the hex, and chain or bond bonuses.

## An encounter does not appear

Template registered; `locationTypes` includes the location's subtype; within awareness range; `visibleTo` gate; prerequisites (traits, attachments, chain steps); outgrown (`OUTGROWTH_CAP_THRESHOLD`); cooldown.

## An outcome looks wrong

1. Confirm who the actor is. `@hero` may not resolve to who you think.
2. The step's `reach` decides which capability is tested. Strong in one reach says nothing about another.
3. Read `computeResolutionModifiers()` in the trace.
4. Chance is clamped at both ends, so nothing is certain or impossible.
