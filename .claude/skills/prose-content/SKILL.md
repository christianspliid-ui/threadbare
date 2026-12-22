---
name: prose-content
description: The standing rules for prose a player reads (encounter templates, outcomes, foreshadowing clauses). Load before writing or editing game prose or content tables.
---

# Writing prose for the game

What the game should feel like is in `GAME.md`, how its systems connect and what Christian decided about each is in `Docs/design/README.md`, and the one name for each concept is in `Docs/ubiquitous-language/` (search it, do not load it). Content lives in `src/data/`; read a neighboring entry of the same kind before writing a new one. This page holds the rules that are not visible in the data.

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

## Card names

Christian, 2026-12-18: "look at cards from other games magic the gathering, arkham horror lcg, and look at the grammar they use in naming cards. lets learn from that." Read from Magic's Foundations set and Arkham Horror's events and skills; the 54 library cards (`src/data/nudge-card-library.ts`) were renamed by it.

- **Name the thing, not the instruction.** Both games name most spells and events as a noun phrase: Deadly Riposte, Moment of Triumph, Hiding Spot, Eidetic Memory. Ours were all "Verb The Noun" (Read The Pattern, Read The Architecture, Mark The Place), so every name had one rhythm and none stuck.
- **Mix the shapes.** One noun (Reprieve, Ambush), adjective and noun (Keen Eye, Heroic Rescue), noun of noun (Stroke of Midnight, Pillar of Light), an idiom (Coin in the Air, Letter of the Law, Fight or Flight, No Stone Unturned). An imperative is the rare one, kept for a card that is a blunt act.
- **One to three words, four at most.** No two library cards open on the same word.
- **A picture you can see, that hints at the job.** "Soft Landing" is a floor, "Second Wind" is one more push, "Borrowed Time" is paid for later. The effect stays in the hover.
- **The god's hand, never the mortal's choice.** Christian, 2026-12-18: "how do we make sure that the card names are still relevant to being a god influencing indirectly?" A name is something that happens to or around the mortal, which a bystander would call luck, weather, a feeling or a sign (Fair Wind, Sudden Urge, Lucky Find, Coin in the Air), or the god's own act where the card is played openly (Thunderclap, Sign from Above, Thumb on the Scale). It never names a decision the mortal makes or a manner of acting: "By the Book", "The Easy Way", "All or Nothing" and "Head Start" failed this and became Letter of the Law, Unlocked Door, Coin in the Air and Early Thaw. Test: could the mortal say "I chose to ..." with the name? Then it is the mortal's card, not the god's.
- **Plain words.** No invented compounds, no high-fantasy coinage. Small words lowercase inside a name (Thumb on the Scale).
- **Scene cards follow the same rules** (847 renamed 2026-12-18). `cardNameShapeProblem` (`src/data/content-eval/doctrineV2Checks.ts`) flags a name over four words and an order ("Still The Wind") that is not in `ORDER_NAMES_KEPT`; it cannot judge the god's-hand test, so that one is yours. A scene's copy of a library card takes the library card's name. Title Case, small words lowercase.
