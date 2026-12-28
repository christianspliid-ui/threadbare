# What is next

The one list. At most ten goals, in order, each written as something a player would notice. Every goal says how we will know it is met: scorecard rows at [threadbearer.co/dashboards](https://threadbearer.co/dashboards/) (their ids in backticks), or a picture or a play when no number can say it. Christian's feedback reorders this list.

Rules for this file, checked by `npm run check:steering`:

- Ten goals at most. Each has **Met when**, **Scorecard**, **Now** and **Next**.
- A finding from the dashboards, the symbol page, an agent player or Christian goes under the goal it belongs to, or into "Small things". It does not start a list of its own.
- When a goal is done, delete it; `git log -p NEXT.md` keeps it.
- A scorecard row that is not met and belongs to no goal is watched, not worked on. Promote it by giving it a goal.

Reordered 2026-12-11; `story-repeats` watches the struck goal "a story is never told twice".

## Goals

1. **The First stays a person after the opening.** What the opening said about her and what you chose for her come back in her scenes, and her age reads as a story a player could retell, not a list of chores.
   - **Met when:** most of what the First does in an age is a story, the people in her scenes have names and return, and a played age's transcript shows the opening's premise coming back.
   - **Scorecard:** `first-own-chapters`, `scenes-named-cast`
   - **Now:** About a third of the chapters a player is shown for the First follow from her own story (8 of 19 to 83 in six ages); the rest are drawn from the deck. 60% of scenes open with a named person. All 24 openings return (`first-thread-stories.ts`): a return, a close and a third chapter by autumn; nothing in year two. Agent players: her own returns are the best moment (12-24: all). Since 12-26 reputation scenes open only for a mortal who has the name, and the journey visions are concrete.
   - **Next:** her own story in year two (the first year now ends it); everyday scenes cast named people who persist instead of "the Father"; a mark for a chapter her path pulled (its line left the prose 12-26); sequels for the six reputation scenes without one (`name-sequels.ts`).

2. **A mortal's story lasts long enough to be an arc.** A game holds three to six mortals (Christian, 2026-12-06), and losing one is an event, not the usual end of season two.
   - **Met when:** most held mortals still have their story when nobody plays, and the First lives through most played ages.
   - **Scorecard:** `held-keep-story`, `first-alive`
   - **Now:** with nobody playing, 8 of 9 held mortals are dead or mad by tick 235. The First dies in half of played ages. Loss wear (`lossWear.ts`) is the cause; Christian asked for it, but too hard.
   - **Next:** soften loss wear so an ending comes from a run of losses, not the first season; since 12-26 a held mortal shows a quintessence meter and the chance the next loss is the last; unplayed by a person.

3. **A loss is a cool failure, and what an ending promises comes back.** Christian: "just failing with no consequence is boring"; the aftermath is a payoff, good or bad.
   - **Met when:** a lost scene leaves its own ending and a mark on the world, and an ending that holds a thread open plants a sequel that arrives with its people in it.
   - **Scorecard:** `loss-leaves-something`, `promise-kept`, `sequel-returns`
   - **Now:** 386 of 555 scene paths (70%) leave something on a loss (`npm run census:losses`). 24 of 142 endings promise a sequel and plant nothing (`npm run census:promises`). A planted sequel does return (96%). Agent players: a loss pays boons, so it does not read as losing. 12-26: a held mortal's named sequel is her next chapter (`HELD_SEQUEL_NEXT_CHAPTER`); the fire's peg has its scene; the census skips hooks whose concept is only a hover (493 endings if counted).
   - **Next:** written loss endings, most-met first (98 paths still borrow the win's ending, 71 are empty); sequels for the 24 endings (the comet omen and The Apotheosis lead; a generic fallback was rejected); 16 endings promise a story no scene tells; losses that plant a threat at the place.

4. **Your hand shows in the story.** The cards are asked for, belong to the scene, and playing them changes what happens next. Christian: scenes and undertakings are "the meat and potatoes".
   - **Met when:** cards turn a fair share of the rolls they are played on, the god uses most of the cards it holds, and the age cannot be won without playing.
   - **Scorecard:** `cards-turn`, `cards-cast`, `mandate-hands-off`
   - **Now:** a story that waits for you is harder and every card counts double (`godsHandWeight.ts`). Played (`tune:reading --play`): a step rolls 0.39 bare, 0.63 played; cards turned 28% of rolls; 6 of 18 mortals lost (target: a quarter to a third); nobody playing loses 8 of 12, so goal 2's test needs rewriting for the played game. Hands: five picture cards, one per job. Deck: seven, plus one of three per won story. "Your cards did not move them" reads as "the card did nothing" (again 12-28). Whether a Doomed that paid cards fix is a fair warning is Christian's call.
   - **Next:** authored pairs doing one job; the free card is always played; plain card lines; a picture per moment card; outcome prose that changes with the card; `cards-turn` counts choice steps that never roll.

5. **An age is one full cycle: the First's whole journey and the god's four seasons.** Christian, 2026-12-11: "a full story arc for the first is a good size of game"; the god grows "young, growing through spring, growing into summer, becoming powerful, going into autumn, becoming at the peak of your powers and wisdom, and then, winter sort of settling and getting ready for the next cycle"; "that's what should be what a cycle of the game is about, not the amount of time", and a person "should be able to play it casually within 4 hours". The Mandate "should be a great, flexible set of win conditions".
   - **Met when:** every played age carries the First through Call, Trials, Crisis, Ordeal and Return (`journeyEngine.ts`), the god climbs all four rungs (`godProgression.ts`) on the way, a person could play it within four hours, and at least three of the four ways to win are seen.
   - **Scorecard:** `journey-complete`, `cycle-hours`, `win-paths`
   - **Now:** an age is one year (`DEFAULT_DOOM_TICKS` 470). Standard games reach the First's Return about day 24, close day 28, with 42 to 61 story steps and rungs on days 3, 7, 13, 17. The loops fit it (`npm run model:loops`): one pace of stories (25 to 32), offers days 4 to 16, Apotheosis reachable, Dominion needs 12 and counts the god's places. Since 12-27 the Mandate is four counts on the rail, each move named. Since 12-28 every scene a mortal walks into is a chapter and counts (`REGISTRY_SCENES_ARE_CHAPTERS`); Legend needs 18; unplayed. One bar or all four is unclear; a thread tier rises unexplained. A held wellspring was lost off screen unwarned.
   - **Next:** the god's map loop (Christian, 12-17). Map economy: claimed places pay, rivals desecrate them, a Places line shows each, a claimed place gives a town card; next: price, building, absence; the map marks open moves and asks once a chapter (not yet town cards, a lean, a binding); the one-year age is unplayed by hand; Remembrance ends at 36 to 53%; the model's two misfits: mortals lost now fits (6 of 18) and panels (eleven, one per two First stories of about thirteen); spring is thin where the First walks far; the second binding is often unaffordable; time a person against the model's 3.1 hours.

6. **The first year pulls you in and is quiet enough to hear the story.**
   - **Met when:** a new player meets a scene and a moving world early, is never stuck, and the first year does not talk over the story.
   - **Scorecard:** `first-scene`, `world-moves`, `reading-share`, `longest-wait`, `trips`
   - **Now:** the game opens on three mortals, the First's first scene is three cards written for her own moment, the map opens clear and running, and the god's origin, grudge and name come back in spring (`src/engine/coldOpen.ts`). Not yet: spheres that follow the cards played, a court choice. The first map is quiet (`QUIET_FIRST_MAP`): the First, her thread, the hand, one pool; a panel every second story; no hint lines (Christian). Lessons (`lessons-content.ts`): Move and the circle wait for her first closed story, then claim, tend, defend and seek each come when the one before is done. Agent players: a waiting chapter is left to find on the map; a vision takes the click; Round 11: the clock stopped 9 to 11 times in a season and a half and a third of the stops had nothing to decide (one-button gifts, Acknowledge); offers now wait half a day after a stop (`OFFER_STOPS_APART_TICKS`); "A move is open" does not say what the move is. Whether 97% reading is a fault is Christian's call.
   - **Next:** no pause for a walk nobody ordered (`avatar_arrival`; lead: a company routes the god as a member); agree the targets with Christian, and whether the quiet first map is right (he was asked 12-16); lessons for Rivals and the panels (still a turn in line); lessons arrive quietly now, so show sight from held ground on the map; the arrival notices are still sentences; the Chronicle opens on old lore, not her story.

7. **Screens speak in marks, not in repeated words.** Christian, 2026-12-11: "move the concept word to the tooltip, use the icon in the UI is the general rule."
   - **Met when:** the [symbol page](https://threadbearer.co/symbols/) shows no scale that is words only and no mark with two meanings.
   - **Scorecard:** by picture: the symbol page's verdict column, retaken with `npm run symbols:capture`.
   - **Now:** 15 scales, 6 words only, the dot does six jobs. Work list: the page's "What I'd change first". An unsphered card pays from the fullest pool; the rail now shows its price alone, but the scene hand still names the pool: one "any essence" mark there too. The Bargain mark has no hover. Fated, the best odds, is grey and Favorable green (`--forecast-*-rgb`).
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

- **Would they keep playing** (`christian-verdict`, `agent-verdict`): the judges of everything above. Agent players stand at 2.7 of 4 (rounds in `rounds.json`). Round 10 (12-28): maybe-yes, maybe-yes, maybe. Round 11 (12-28, new clock): maybe-yes, maybe, maybe-no; the skimmer lost seven rolls of seven on good odds (the model wins 22 of 23).
- **The engine keeps up** (`same-seed`, `tick-cost`, `nightly-tests`): a tick costs 119 ms and gets 1.6 times slower over a run. `agent_decision` (ambitions finding targets, `findValidTargets`) and `unified_action_progress` are the large phases; the distance matrix rebuilds 374 times in 520 ticks; nobody has asked whether the world should hold twice as many people by year two. Frame rate on a real graphics card is still unmeasured.
- **Names keep the tone** (`name-leaks`): "Horsepolis" beside "Wraithwood"; a seed label that prints `{location}` unfilled.
- **Written scenes that play**: 36% of drawable scenes never played in three worlds (Content tab).

## Small things seen, not yet fixed

Fix when the screen is open anyway.

- Scene: the deciding step's prose tells the act as done before the roll; a time-running window (Read the Threads) lets a step go by; every scene shows the First's portrait; the same sentence in three chapters ("The Shushia keep no closed doors").
- Rail and notices: "Needs you" rows stuck on "after this" for a season; upkeep is invisible.
- Binding: most offered people are strangers; a bound mortal reaches tier 4 in two seasons and is offered The Apotheosis before the First; whether other mortals may ascend is Christian's call.
- Agent players: "your presence is not here" beside the god's marker (not traced); a lost claim followed at once by "A long work comes to its hour" for the same claim.
- Round 9: a chapter opening on step 2 (again 12-28); the same three reward cards twice; the Grand Tournament final showed no result.
- Round 10: a scene's header and corner name different towns; First Devotion refused one hex away; the culture line about a reeve's warrant fits no fight or fire; a real Earth map in the trading-house memory.
- Round 11: a mortal's death is one grey row, no scene of its own; a second mortal's result arrives after the First's next story; a held mortal's portrait is a letter in stories; a card never says how much it adds; the god's own cast shows no odds; skill is a word, not a number; The Call has no hover and no stated effect.
- 12-24: The Stone's Judgement plants "a generation has passed" 50 ticks later, on any fellowship errand; a prayer line names an altar anywhere (`card-answer-content.ts`).
- Numbers one hover away (veteran player): boon size, upkeep per tick, what an origin, flaw or path does.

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
- Targets are guesses until Christian agrees them (`TARGETS_AGREED`). So far: the First's journey completes, and an age fits in four hours.

## Housekeeping (not player-facing, do when cheap)

- Trim unused commands from `package.json`.
- Remove `.github/workflows/linear-autoclose.yml` once the pull requests still carrying ticket numbers have merged.
- The required check named "Docs gates" is an empty job in `ci.yml`. Drop it from the branch ruleset, then delete the job.
- The word list's Process chapter still describes the ticket-era closeout; 231 entries cite tickets. Trim when touched.
