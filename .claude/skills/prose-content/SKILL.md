---
name: prose-content
description: The standing rules for prose a player reads (encounter templates, outcomes, foreshadowing clauses). Load before writing or editing game prose or content tables.
---

# Writing prose for the game

What the game should feel like is in `GAME.md`, and the one name for each concept is in `Docs/ubiquitous-language/`. Content lives in `src/data/`; read a neighboring entry of the same kind before writing a new one. This page holds the rules that are not visible in the data.

## Who acts

The player is a god who watches through threads and nudges. A choice offered to the player is something the god does (whisper, send a vision, steady, strengthen, withdraw), never something the mortal says or does.

## Five questions for every piece

1. Does it create a human condition the player recognizes ("exposed", "indebted"), not a stat change?
2. Does it make the player want to know what happens next? "The negotiation failed" is a dead end. "The negotiation failed, and the merchant's apprentice heard every word" is a hook.
3. Is every fact stated plainly, by a narrator? Name who and what follows. Do not write from inside the mortal's head.
4. For a failure: would the player sometimes prefer it to success? A failure that is only punishment is not a cool failure, and a loss that changes nothing is a defect.
5. Does it use what the engine knows (placeholders for names, places, bonds), so it reads as this mortal's story and not anyone's?

## Register

Plain and concrete, one idea per sentence, dry wit over ornament. No archaic diction, no stacked metaphor. Heightened language is for the few designated peak moments only. Settle what is tested, what each outcome costs and what the world remembers first; then state it directly in the fields.

## Names and history

Christian, 2026-12-17: "the hold of witness skyfield? wtf!?" and "when it comes to historical stuff i think less is more."

- A name is a short made-up proper noun or a plain compound ("Korrash", "the Elsin", "Lowmere"). Never build a name from concept words ("Witness Skyfield"), and never from a generator without reading fifty of its results first.
- A dead empire or a past event gets one plain fact. No quotation, no italics, no list of what it left.
- Interface text says what a thing does in game terms, in one short sentence. No mood line and no slide talk.

`npm run text:plain` ranks the content files by ornate wording (stock poetic words, dramatic dashes, "not X but Y", vague "something", similes); `-- --file <path>` lists a file's marked lines. CI fails when the total rises, so reword a line in the file you touch rather than raising the kept number.

## Foreshadowing clauses

`src/data/foreshadowing-content.ts` holds interchangeable clauses that `src/engine/foreshadowing/` assembles from the mortal's real motive. Each clause must stand alone beside any other.

- Use the typed slots, never a bare pronoun or verb: `{name}`, `{subject}` / `{Subject}` (he, she, they), `{object}` (him, her, them), `{place}` (a location, never an encounter title), `{matter}`, `{v:lemma}` (verb conjugated to the subject).
  - Right: `'{Subject} {v:believe} the road ends somewhere worth standing.'`
  - Wrong: `'{Subject} believes ...'` renders "They believes". `'... draws {subject} back'` renders "draws they back".
- Never name the encounter. Never open on "Something about it"; name the pull.
- Present tense, third person, ends in a full stop, no slot left unfilled.
- Write the kind of motive, not its number.
- The low-knowledge sentence already gets a hedge added; do not hedge inside the clause as well.
- `composeReceipt.test.ts` sweeps every pool for agreement and case. A new pool must be added to its sweep arrays or it ships unchecked.
- Check the result with `window.__DEBUG.getForeshadowing(name)`.
