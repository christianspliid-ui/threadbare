# What is next

The one list. At most ten goals, in order, each written as something a player would notice. Every goal says how we will know it is met: scorecard rows at [threadbearer.co/dashboards](https://threadbearer.co/dashboards/) (their ids in backticks), or a picture or a play when no number can say it. Christian's feedback reorders this list.

Rules for this file, checked by `npm run check:steering`:

- Ten goals at most. Each has **Met when**, **Scorecard**, **Now** and **Next**.
- A finding from the dashboards, the symbol page, an agent player or Christian goes under the goal it belongs to, or into "Small things". It does not start a list of its own.
- When a goal is done, delete it. What was built is in the pull requests and in `git log -p NEXT.md`; this file holds only what is open.
- A scorecard row that is not met and belongs to no goal is watched, not worked on. Promote it by giving it a goal.

Reordered 2026-12-11; `story-repeats` watches the struck goal "a story is never told twice".

## Goals

1. **The First stays a person after the opening.** What the opening said about her and what you chose for her come back in her scenes, and her age reads as a story a player could retell, not a list of chores.
   - **Met when:** most of what the First does in an age is a story, the people in her scenes have names and return, and a played age's transcript shows the opening's premise coming back.
   - **Scorecard:** `first-own-chapters`, `scenes-named-cast`
   - **Now:** About a third of the chapters a player is shown for the First follow from her own story (8 of 19 to 83 in six ages); the rest are drawn from the deck. 60% of scenes open with a named person. All 24 openings return (`first-thread-stories.ts`), each from the way its opening scene ended, with that scene's people: a return, a close, and a third chapter a season after the close (autumn of year one); nothing of hers in year two. Agent players (12-16): the sister thread went quiet and generic journey visions (`TRIALS_FALLBACK`) were the skimmer's quit point. 12-17: the story player's best moment was Ondra's own opening ("She has eaten alone for nine years"); the lean list between chapters ("Spar with a Stranger", "Drill the Watch") read as chores.
   - **Next:** her own story in year two (the first year now ends it); everyday scenes cast named people who persist instead of "the Father"; the generic journey visions.

2. **A mortal's story lasts long enough to be an arc.** A game holds three to six mortals (Christian, 2026-12-06), and losing one is an event, not the usual end of season two.
   - **Met when:** most held mortals still have their story when nobody plays, and the First lives through most played ages.
   - **Scorecard:** `held-keep-story`, `first-alive`
   - **Now:** with nobody playing, 8 of 9 held mortals are dead or mad by tick 235, most before tick 130. The First dies in half of played ages. Loss wear (`lossWear.ts`) is the cause; Christian asked for it ("as the losses mount the quintessence stat should fall") and it is tuned too hard.
   - **Next:** soften loss wear so an ending comes from a run of losses, not the first season; quintessence shown as a mark the player can read before it is too late (see goal 7).

3. **A loss is a cool failure, and what an ending promises comes back.** Christian: "just failing with no consequence is boring"; the aftermath is a payoff, good or bad.
   - **Met when:** a lost scene leaves its own ending and a mark on the world, and an ending that holds a thread open plants a sequel that arrives with its people in it.
   - **Scorecard:** `loss-leaves-something`, `promise-kept`, `sequel-returns`
   - **Now:** 386 of 555 scene paths (70%) leave something on a loss (`npm run census:losses`). 24 of 142 endings promise a sequel and plant nothing (`npm run census:promises`). A planted sequel does return (96%). Agent players (12-14, 12-16, again 12-17): a loss pays boons ("Lost", then "Boon: Mandate … raised your Mandate far"), so losing does not read as losing. Since 12-16 a lost ending shows one "Learned from losing" row, a held mortal's loss shows "Worn down" (warning once another loss can end the story), and an at-cost win always names its price.
   - **Next:** written loss endings, most-met first (98 paths still borrow the win's ending, 71 are empty); sequels for the 24 endings (the comet omen and The Apotheosis lead; a generic fallback was rejected); 16 endings promise a story no scene tells; losses that plant a threat at the place.

4. **Your hand shows in the story.** The cards are asked for, belong to the scene, and playing them changes what happens next. Christian: scenes and undertakings are "the meat and potatoes".
   - **Met when:** cards turn a fair share of the rolls they are played on, the god uses most of the cards it holds, and the age cannot be won without playing.
   - **Scorecard:** `cards-turn`, `cards-cast`, `mandate-hands-off`
   - **Now:** a story that waits for you is harder and every card counts double (`src/engine/godsHandWeight.ts`). Six worlds, every card played (`tune:reading --play`): a step rolls 0.39 bare, 0.63 with the hand; cards turned 28% of rolls (was 14%); 7 of 24 mortals lost (target: a quarter to a third); nobody playing loses 8 of 12, so goal 2's test needs rewriting around the played game. Agent players (12-16): Doomed that two free cards make Fated. 12-17: two of three lost on Favorable after playing cards and called the cards pointless; the best moments were scenes where each card got its own line (Ledger by Lamplight, Word from the Wall); "Your cards did not move them" (`CAUSE_CARD_SWAY.unmoved`, the mortal's choice, not the roll) reads as "the card you paid for did nothing". Since 12-16 free cards move the odds by their written amount and only priced cards count double (`FREE_CARDS_COUNT_DOUBLE`); whether a Doomed that paid cards fix is a fair warning is Christian's call.
   - **Next:** a picture per moment card; outcome prose that changes with the card; `cards-turn` counts choice steps that never roll; "did not move them" and "turned it" on one scene.

5. **An age is one full cycle: the First's whole journey and the god's four seasons.** Christian, 2026-12-11: "a full story arc for the first is a good size of game"; the god grows "young, growing through spring, growing into summer, becoming powerful, going into autumn, becoming at the peak of your powers and wisdom, and then, winter sort of settling and getting ready for the next cycle"; "that's what should be what a cycle of the game is about, not the amount of time", and a person "should be able to play it casually within 4 hours". The Mandate "should be a great, flexible set of win conditions".
   - **Met when:** every played age carries the First through Call, Trials, Crisis, Ordeal and Return (`journeyEngine.ts`), the god climbs all four rungs (`godProgression.ts`) on the way, a person could play it within four hours, and at least three of the four ways to win are seen.
   - **Scorecard:** `journey-complete`, `cycle-hours`, `win-paths`
   - **Now:** the journey is paced by the Doom. A won Mandate no longer closes the age while the First's journey is open (`ageCloses.ts`, PR 2967): seeds 42 and 99 won by Legend at Doom 0.55 and 0.65 and played on through the Ordeal and Return to close at 0.80. An arc today is about 30 to 40 scene steps in 13 to 20 stories plus 7 journey visions for the First, about 50 stops in all, which is roughly two hours for a person holding one to three mortals (an estimate at two minutes a stop; a bot's minutes are not a person's). Only Legend and Apotheosis are ever won.
   - **Next:** the god's map loop (Christian, 12-17: moving lets the god "perceive and influence within their sphere of influence" and build up places "to support your agents"): built: a circle where priced cards count 1.5×, sized by held places under a rung cap (`godsCircle.ts`); a story by a held place is easier (`heldGround.ts`); claim cards land in it; next: absence costs; one decision a chapter; Legend is won before halfway with four mortals; calibrate Dominion; estimate the stops against the four hours.

6. **The first year pulls you in and is quiet enough to hear the story.**
   - **Met when:** a new player meets a scene and a moving world early, is never stuck, and the first year does not talk over the story.
   - **Scorecard:** `first-scene`, `world-moves`, `reading-share`, `longest-wait`, `trips`
   - **Now:** the game opens on three mortals, the First's first scene is three cards written for her own moment, the map opens clear and running, and the god's origin, grudge and name come back in spring (`src/engine/coldOpen.ts`). The first map is quiet since 2026-12-16 (`QUIET_FIRST_MAP`): the First, her thread, the hand and one pool; a pool becomes a row at its first spend; a panel arrives every second story; no hint lines (Christian 12-17: explanations are hovers, `FIRST_USE_CAPTIONS_ON_SCREEN`). Rows last read before the new opening (first scene 3:45 in, 97% reading); read again. Agent players 12-17 (before these changes), all three: the worst moment was the wall of pools (11 or 12 by the third story), lenses and a panel note after every story; the story player nearly quit on the first full map, the skimmer at the second chapter. The origin and grudge pictures arrive mid-game with no frame. Whether 97% reading is a fault is Christian's call.
   - **Next:** agree the targets with Christian, and whether the quiet first map is right (he was asked 12-16); tie Doom, Investiture and the lenses to their first use instead of a turn in line; the arrival notices are still sentences; the Chronicle opens on old lore, not her story.

7. **Screens speak in marks, not in repeated words.** Christian, 2026-12-11: "move the concept word to the tooltip, use the icon in the UI is the general rule."
   - **Met when:** the [symbol page](https://threadbearer.co/symbols/) shows no scale that is words only and no mark with two meanings.
   - **Scorecard:** by picture: the symbol page's verdict column, retaken with `npm run symbols:capture`.
   - **Now:** 15 scales, 6 words only, the dot does six jobs. The page's "What I'd change first" is this goal's work list. An unsphered card pays from the fullest pool; the rail now shows its price alone, but the scene hand still names the pool (it puzzled all three agent players in every round since 12-14): one "any essence" mark there too. The Bargain mark has no hover.
   - **Words (Christian, 2026-12-17):** story "less poetic", history "less is more", UI "more technical". `npm run text:plain` ranks ornate files; CI holds the count. Next: notices, scene header, journey visions, rival scheme results.
   - **Next:** each scale its own shape; the scene screen first; one hover system; a mark for rarity and quintessence; a check that fails when a label repeats on one screen (then this goal gets a scorecard row).

8. **The map is an atlas.** Painted, named, worth browsing, and it shows where stories are happening.
   - **Met when:** Christian looks at the map and wants to browse it.
   - **Scorecard:** by picture: `atlas-picture` (pictures of the map at three zoom levels, shown to Christian).
   - **Now:** dusk ground, rivers, landmarks, held mortals named with their road ahead, the Crossroads on the map. Since 2026-12-12 each card has its own range from the god's presence (`card-reach-content.ts`: own hex by default, 2 or 5 hexes or anywhere for sight, dreams, whispers, a herald, a strike; Christian: "like dnd spells the answer depends on the 'spell'"), except through a thread.
   - **Now (details, 12-17):** hover names place and kind; a town's hex opens the town, whose page lists the Places that matter; Explore (a day, lost if the god leaves) finds more; other hexes open their land.
   - **Next:** a Place's title repeats its town; a land's name and its "At" line name two places; abilities that extend a card's range (Christian asked for them, none exist yet); the range mark on the card face, not only the rail; the Crossroads panel covers the lower left and shows one mortal; unknown land cannot be clicked in Move; roads cut corners.

9. **A hunt runs on what the hunter has heard, and you can follow it.** A mortal with a vow hears a rumour, goes there, asks, and picks up the next lead; each stop can be a scene.
   - **Met when:** a played age shows a vow, a chase and its end to the player.
   - **Scorecard:** by play: the `npm run play:run` transcript and `npm run census:hunts`.
   - **Now:** the avenger always knows where the enemy is and sets out only within 12 hexes. No vow reached the player in a full run. The remaining wants builds wait on this.
   - **Next:** rumour-led hunts; ordinary people hold a want, so "Wants" is not empty on the binding offer.

10. **The ending retells the run.** The scenes, your choices and the cool failures come back, and the two ending screens agree.
    - **Met when:** a player reading the ending recognises their own game.
    - **Scorecard:** by play: the ending screens of a played age (`node scripts/look.mjs`).
    - **Now:** the ending tells the First's fate, her last two scenes, up to three other mortals and any honour earned.
    - **Next:** your own choices; the second screen is still the game frame with a paused clock; the first sentence is machine-made ("Seren won The Third Watch. The work on Iron went well, and your cards held it.").

## Watched, not worked on

Scorecard rows with no goal. Promote one when it turns red and matters more than a goal above.

- **Would they keep playing** (`christian-verdict`, `agent-verdict`): the judges of everything above. Agent players stand at 2.0 of 4 ("maybe"); rounds 3, 4 and 5 (2026-12-14, 12-16, 12-17): maybe, maybe, maybe-no each time.
- **The engine keeps up** (`same-seed`, `tick-cost`, `nightly-tests`): a tick costs 119 ms and gets 1.6 times slower over a run. `agent_decision` (ambitions finding targets, `findValidTargets`) and `unified_action_progress` are the large phases; the distance matrix rebuilds 374 times in 520 ticks; nobody has asked whether the world should hold twice as many people by year two. Frame rate on a real graphics card is still unmeasured.
- **Names keep the tone** (`name-leaks`): "Horsepolis" beside "Wraithwood"; a seed label that prints `{location}` unfilled.
- **Written scenes that play**: 36% of drawable scenes never played in three worlds (Content tab).

## Small things seen, not yet fixed

Fix when the screen is open anyway.

- Scene: the deciding step's prose tells the act as done before the roll; a time-running window (Read the Threads) lets a step go by; a result cut mid-sentence; every scene shows the First's portrait; the same sentence in three chapters ("The Shushia keep no closed doors"; again 12-14 as "The Skoto").
- Rail and notices: "Needs you" rows stuck on "after this" for a season; upkeep is invisible; three seconds of bare map after pressing Needs you.
- Binding: most offered people are strangers; a bound mortal reaches tier 4 in two seasons and is offered The Apotheosis before the First, then again each season (`ASPECT_REOFFER_COOLDOWN_TICKS`); whether other mortals may ascend is Christian's call; with two mortals a routine scene came twice.
- Opening: one meeting portrait has its title painted into the picture.
- Agent players: Thorne's skill hover says "she"; "your presence is not here" beside the god's marker (both not traced). 12-17: "Mirael thinks less of Mirael now" in the ring fight's aftermath (`fair-bout.ts`, `{cast:champion}` became the actor; not traced); "Fits the voice behind the general." opens many chapters as a bare fragment (the First's path line, `fitsPath`); a lost claim followed at once by "A long work comes to its hour" for the same claim; a waiting chapter did not open after "Let it be" on a Trouble dilemma.
- Numbers one hover away (veteran player): odds as a percent, boon size, upkeep per tick, what an origin, flaw or path does.

## The director's loop

Christian, 2026-12-04: "you need an inner loop that runs super effectively."

1. Read the scorecard and "What to look at" on the [dashboards](https://threadbearer.co/dashboards/). Pick from the goals above, top first, and say which row the build should move.
2. Build. `npm run play:smoke` must pass; read the transcript of `npm run play:run` (`.cache/play-run/transcript.md`, a picture per screen in `.cache/play-run/screens/`; `node scripts/look.mjs scene` shoots one screen in seconds).
3. Send Christian the build and add its row to `scripts/steering/builds.json`: what changed and which rows it aimed at. When he answers, write his words and a verdict there. The Builds tab then shows whether the rows moved.
4. Agent players play the current build twice a week (see `scripts/agent-player/README.md`); their round goes into `scripts/agent-player/rounds.json`.
5. Put what was found under its goal here. Reorder when Christian's reaction or the scorecard says so.

Open on the loop itself:

- `npm run play:smoke` does not yet play one scene.
- The second ending screen is not captured well by `play:run`.
- Add a check when a played build shows a new kind of problem (`scripts/lib/play-transcript-checks.mjs`), and a scorecard row when a number could have caught it (`public/dashboards/evals.js`).
- The test suite earns its keep or goes: 1,900 green files missed repeated stories and a leaked name key. Weigh cost against catches; tell Christian before cutting.
- The scorecard's targets are guesses until Christian agrees them (`TARGETS_AGREED`). Agreed so far: the First's journey completes, and an age fits in four hours.

## Housekeeping (not player-facing, do when cheap)

- Trim `package.json`; many census and measure commands are unused.
- Remove `.github/workflows/linear-autoclose.yml` once the pull requests still carrying ticket numbers have merged.
- The required check named "Docs gates" is an empty job in `ci.yml`. Drop it from the branch ruleset, then delete the job.
- The word list's Process chapter still describes the ticket-era closeout (Definition of Done, Implementation Plan); 231 entries cite ticket numbers. Trim when an entry is touched.
