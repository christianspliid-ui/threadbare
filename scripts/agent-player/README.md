# Agent players

Three players who know only the store blurb play the current build in a browser and say whether they would keep playing. They stand in when Christian has no time to play (his words, 2026-12-08: "can you get a few agents to play through and then continue"). They do not replace his own play; tone and feel stay his call.

A round runs twice a week as a scheduled task, and by hand whenever a build changes what a new player meets. The scorecard at [threadbearer.co/dashboards](https://threadbearer.co/dashboards/) flags a round older than three days.

## Running a round

1. **Serve the build.** `npx vite build`, then `npx vite preview --port 4173 --strictPort`. The live site is not reachable from a cloud session.
2. **Start one browser per player.** `node scripts/agent-player/driver.mjs <port> http://localhost:4173/ <outDir>` for ports 4801, 4802, 4803. Each player drives its browser with `curl` (`/shot`, `/click?x=&y=`, `/hover`, `/key?k=`, `/type?t=`, `/scroll?dy=`, `/wait?ms=`); every call answers with the path of a fresh screenshot.
3. **Brief three players, one per persona** in `scripts/cold-playtest/personas.json` (story lover, strategy veteran, skimmer). Each is a fresh agent that gets `scripts/cold-playtest/player-brief.md` with its persona filled in, plus how to use the curl driver. A player must not read the repository or be told anything about the game beyond the brief. About 20 minutes or 120 actions each.
4. **Do not run `npm test` or `npm run play:run` at the same time.** Together they overload a four-core container and the players time out.

## Writing it down

- Each player's debrief, as written, goes to `/mnt/project-files/director/agent-play-<round>/<persona>-player.md`.
- Add the round to `scripts/agent-player/rounds.json`: per player a `verdict` (no, maybe-no, maybe, maybe-yes, yes), how far they `reached`, their `best` and `worst` moment, where they `wouldQuit`, and a few `findings`, each one sentence in the player's own terms. The dashboards' Agent players tab and the `agent-verdict` scorecard row read this file.
- Put what they hit under the goal it belongs to in `NEXT.md`, or into "Small things". Check each finding against the code or a screenshot first; a player's guess about why is not a finding. `npm run check:steering` must still pass.
- Tell Christian in plain words what the players felt and what was decided from it, in at most five sentences.
