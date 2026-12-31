/* Threadbearer scorecard: the few numbers the game is steered by.
 *
 * One file, two readers. The dashboards page loads it as a plain script before dashboards.js,
 * and the collector imports it under Node to write each reading's scorecard into history.json,
 * so a build can be judged by the row it aimed to move. No imports, no DOM. */

/** Ticks an age is meant to run, and the share of it below which a played age is called short. */
const AGE_INTENDED_TICKS = 850;
const AGE_SHORT_SHARE = 0.5;
/** A bot's minutes are not a person's. A person is assumed to spend this long on each stop (a scene step, a vision, a reaction): reading it and choosing. A guess until real play is measured. */
const HUMAN_MINUTES_PER_STOP = 2;
/** The opening, from the title screen to the first map. */
const HUMAN_OPENING_MINUTES = 5;
/** Christian, 2026-12-11: "a human should be able to play it casually within 4 hours." */
const CYCLE_MAX_HOURS = 4;
const EVAL_FIRST_ALIVE_SHARE = 0.5;
const EVAL_HELD_KEPT_SHARE = 0.5;
const EVAL_CARDS_TURN_SHARE = 0.15;
const EVAL_SCENES_PLAYED_SHARE = 0.6;
const EVAL_OWN_LOSS_SHARE = 0.7;
const EVAL_FIRST_SCENE_S = 180;
const EVAL_LONGEST_WAIT_S = 90;
const EVAL_READING_SHARE = 0.8;
const EVAL_WORLD_MOVES_S = 300;
const EVAL_TICK_MS = 250;
const EVAL_AGENT_VERDICT = 3;
// Of the chapters a player is shown for the First (chores are never shown), the share that
// arrive because of who she is or what she did: her own thread, a sequel, her work. A guess.
const EVAL_FIRST_OWN_SHARE = 0.4;
const EVAL_NAMED_CAST_SHARE = 0.7;
// People cast in a held mortal's scenes who are seen in a second one. A guess: one in three.
const EVAL_PEOPLE_RETURN_SHARE = 0.33;
const EVAL_PROMISE_KEPT_SHARE = 0.9;
const EVAL_SEQUEL_RETURN_SHARE = 0.8;
const EVAL_CARDS_CAST_SHARE = 0.5;
const EVAL_WIN_PATHS = 3;
const AGENT_ROUND_STALE_DAYS = 3;
const VERDICTS = {
  no: { score: 0, label: 'No', level: 'critical' },
  'maybe-no': { score: 1, label: 'Maybe, leaning no', level: 'serious' },
  maybe: { score: 2, label: 'Maybe', level: 'warning' },
  'maybe-yes': { score: 3, label: 'Maybe, leaning yes', level: 'good' },
  yes: { score: 4, label: 'Yes', level: 'good' },
};

/**
 * What the game should feel like, in Christian's words (GAME.md, "What the game should feel like"),
 * and the numbers that stand for each feeling. Every eval has an id; NEXT.md names the ids a goal is
 * measured by (`Scorecard: id, id`), and `npm run check:steering` fails when a name does not match.
 */
const FEELS = [
  { id: 'stories', label: 'Characters you follow', words: 'the opportunity to follow characters and stories' },
  { id: 'failures', label: 'Cool failures', words: "It's not always success. It's just cool failures also." },
  { id: 'alive', label: 'Mortals who are alive', words: 'they make decisions themselves and you can only influence and nudge them' },
  { id: 'choices', label: 'Your choices mattered', words: 'I made a lot of choices, a lot of funny things happened' },
  { id: 'grow', label: 'Start small, build bigger', words: 'you start small and you build bigger' },
  { id: 'atlas', label: 'The world as an atlas', words: 'having the world as a central character' },
  { id: 'door', label: 'The first ten minutes', words: 'not in his words: what a new player meets before deciding to stay' },
  { id: 'verdict', label: 'Would they keep playing', words: 'the judges: Christian first, agent players when he has no time' },
  { id: 'engine', label: 'The engine keeps up', words: 'not a feeling: the floor everything else stands on' },
];
/** Targets Christian has agreed. Every other target is the dashboard's own guess. */
const TARGETS_AGREED = new Set(['journey-complete', 'cycle-hours']);
const BY_EYE = 'eye';

/** The few numbers the game is steered by, grouped by the feeling each stands for. */
function computeEvals(D) {
  const sum = xs => xs.reduce((a, b) => a + (Number(b) || 0), 0);
  const mean = xs => (xs.length ? sum(xs) / xs.length : 0);
  const num = (n, d = 0) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? 'n/a' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }));
  const pct = (n, d = 0) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? 'n/a' : `${(n * 100).toFixed(d)}%`);
  const clock = (sec) => (sec === null || sec === undefined ? 'n/a' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
  const worlds = () => D.worlds ?? [];
  const played = () => D.played ?? [];
  const goalsFor = (evalId) => (D.goals ?? []).filter(g => (g.evals ?? []).includes(evalId)).map(g => g.n);
  const daysAgo = (date) => { const d = Math.floor((new Date(D.generatedAt) - new Date(date)) / 86400000); return !Number.isFinite(d) ? date : d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const rows = [];
  const add = (feel, id, name, now, target, ok, tab, trendKey) => rows.push({ feel, id, name, now, target, ok, tab, trendKey, agreed: TARGETS_AGREED.has(id), goals: goalsFor(id) });
  const full = played().filter(p => p.arm === 'full');
  const none = played().filter(p => p.arm === 'none');
  const greedy = played().filter(p => p.arm === 'greedy');
  const sceneRow = new Map((D.content?.scenes?.rows ?? []).map(r => [r.id, r]));

  // Characters you follow
  const chapters = played().map(p => (p.firstChapters ?? []).map(c => String(c).split(':')[0]));
  if (chapters.some(c => c.length) && sceneRow.size) {
    const isStory = id => sceneRow.has(id) && !sceneRow.get(id).routine;
    // Chores never notify and are not in the ledger, so they are not counted: the old row
    // (stories against chores) measured something no player sees. A chapter is hers when its
    // scene cannot be drawn from the deck and so only arrives planted: her thread, a sequel, her work.
    const shown = sum(chapters.map(c => c.filter(isStory).length));
    const own = sum(chapters.map(c => c.filter(id => isStory(id) && sceneRow.get(id).drawable === false).length));
    if (shown) add('stories', 'first-own-chapters', "The First's chapters that follow from her own story", `${pct(own / shown)} (${num(own)} of ${num(shown)})`, `at least ${pct(EVAL_FIRST_OWN_SHARE)}`, own / shown >= EVAL_FIRST_OWN_SHARE, 'player');
    const repeats = sum(chapters.map(c => { const seen = new Set(); let n = 0; for (const id of c.filter(isStory)) { if (seen.has(id)) n += 1; seen.add(id); } return n; }));
    add('stories', 'story-repeats', 'Stories told twice to the First in one age', `${num(repeats)} in ${played().length} ages`, 'none', repeats === 0, 'player');
  }
  const drawn = sum(played().map(p => p.castScenes?.drawn ?? 0));
  if (drawn) { const named = 1 - sum(played().map(p => p.castScenes?.drawnNobodyBound ?? 0)) / drawn; add('stories', 'scenes-named-cast', 'Scenes that open with a named person in them', pct(named), `at least ${pct(EVAL_NAMED_CAST_SHARE)}`, named >= EVAL_NAMED_CAST_SHARE, 'player'); }
  const castPeople = sum(played().map(p => p.heldCast?.people ?? 0));
  if (castPeople) { const back = sum(played().map(p => p.heldCast?.returning ?? 0)) / castPeople; add('stories', 'people-return', "People in your mortals' scenes who are seen again", `${pct(back)} (${num(sum(played().map(p => p.heldCast?.returning ?? 0)))} of ${num(castPeople)})`, `at least ${pct(EVAL_PEOPLE_RETURN_SHARE)}`, back >= EVAL_PEOPLE_RETURN_SHARE, 'player'); }

  // Cool failures
  const loss = D.content?.scenes?.loss;
  if (loss?.paths) { const own = 1 - (loss.empty + loss.borrowed) / loss.paths; add('failures', 'loss-leaves-something', 'Scene paths where a loss leaves something', pct(own), `at least ${pct(EVAL_OWN_LOSS_SHARE)}`, own >= EVAL_OWN_LOSS_SHARE, 'content'); }
  const prom = D.content?.scenes?.promises;
  if (prom?.made) add('failures', 'promise-kept', 'Endings that promise a sequel and plant one', `${pct(prom.kept / prom.made)} (${num(prom.kept)} of ${num(prom.made)})`, `at least ${pct(EVAL_PROMISE_KEPT_SHARE)}`, prom.kept / prom.made >= EVAL_PROMISE_KEPT_SHARE, 'content');
  const due = sum(played().map(p => (p.sequels?.planted ?? 0) - (p.sequels?.waiting ?? 0)));
  if (due > 0) { const back = sum(played().map(p => p.sequels?.returned ?? 0)) / due; add('failures', 'sequel-returns', 'Planted sequels that came back in the same age', pct(back), `at least ${pct(EVAL_SEQUEL_RETURN_SHARE)}`, back >= EVAL_SEQUEL_RETURN_SHARE, 'player'); }

  // Mortals who are alive
  const heldAll = worlds().flatMap(w => w.held?.mortals ?? []);
  if (heldAll.length) { const kept = heldAll.filter(m => !m.ended).length; add('alive', 'held-keep-story', 'Held mortals who keep their story, nobody playing', `${kept} of ${heldAll.length}`, `at least ${pct(EVAL_HELD_KEPT_SHARE)}`, kept / heldAll.length >= EVAL_HELD_KEPT_SHARE, 'player'); }
  if (played().length) { const alive = played().filter(p => p.end?.firstAlive).length; add('alive', 'first-alive', 'The First is alive when a played age ends', `${alive} of ${played().length} ages`, `at least ${pct(EVAL_FIRST_ALIVE_SHARE)}`, alive / played().length >= EVAL_FIRST_ALIVE_SHARE, 'player'); }

  // Your choices mattered
  const withCards = sum(greedy.map(p => p.heldWithCards ?? 0));
  if (withCards) { const turned = sum(greedy.map(p => p.cardSwingCounts?.turned ?? 0)); add('choices', 'cards-turn', 'Scene steps where the cards turned the roll', `${turned} of ${withCards} (${pct(turned / withCards)})`, `at least ${pct(EVAL_CARDS_TURN_SHARE)}`, turned / withCards >= EVAL_CARDS_TURN_SHARE, 'player'); }
  if (none.length) { const n = none.filter(p => p.end?.mandateCompleted).length; add('choices', 'mandate-hands-off', 'Mandate won with no cards played', `${n} of ${none.length} seeds`, 'none', n === 0, 'player'); }
  const held = new Set(played().flatMap(p => p.heldCardIds ?? []));
  if (held.size) { const cast = new Set(played().flatMap(p => Object.keys(p.castsById ?? {}))); add('choices', 'cards-cast', 'God cards held that were cast at least once', `${cast.size} of ${held.size}`, `at least ${pct(EVAL_CARDS_CAST_SHARE)}`, cast.size / held.size >= EVAL_CARDS_CAST_SHARE, 'progress', 'godCardsCast'); }

  // Start small, build bigger
  // Christian, 2026-12-11: a game's size is the First's full story arc and the god's cycle of seasons, not a
  // number of ticks, and a person playing casually should get through one within four hours.
  const handsOn = played().filter(p => p.arm !== 'none');
  if (handsOn.length) { const done = handsOn.filter(p => p.end?.returnEnding || p.end?.apotheosis).length; add('grow', 'journey-complete', "Played ages where the First's journey reached its end", `${done} of ${handsOn.length}`, 'every age', done === handsOn.length, 'player'); }
  if (full.length) { const stops = mean(full.map(p => (p.heldSteps ?? 0) + (p.visionsAnswered ?? 0) + (p.reactionsTaken ?? 0))); const hours = (HUMAN_OPENING_MINUTES + stops * HUMAN_MINUTES_PER_STOP) / 60; add('grow', 'cycle-hours', 'A person would need, for one age', `about ${num(hours, 1)} hours (${num(stops)} stops, an estimate)`, `at most ${CYCLE_MAX_HOURS} hours`, hours <= CYCLE_MAX_HOURS, 'player'); }
  const wonBy = new Set(played().map(p => p.end?.wonByPath).filter(Boolean));
  if (played().length) add('grow', 'win-paths', 'Different ways the Mandate was won across played ages', `${wonBy.size} of 4${wonBy.size ? ` (${[...wonBy].join(', ')})` : ''}`, `at least ${EVAL_WIN_PATHS} of 4`, wonBy.size >= EVAL_WIN_PATHS, 'player');

  // The world as an atlas
  add('atlas', 'atlas-picture', 'The map is worth browsing and shows where stories happen', 'no number', 'judged from pictures of the map', BY_EYE, 'about');
  if (Number.isFinite(D.repo?.debt?.wordLeaks)) add('atlas', 'name-leaks', 'Code words that leak into what a player reads', num(D.repo.debt.wordLeaks), 'none', D.repo.debt.wordLeaks === 0, 'tech');

  // The first ten minutes
  const f = D.first;
  if (f) {
    add('door', 'first-scene', 'First scene arrives', f.firstSceneS === null ? 'never' : `${clock(f.firstSceneS)} in`, `within ${clock(EVAL_FIRST_SCENE_S)}`, f.firstSceneS !== null && f.firstSceneS <= EVAL_FIRST_SCENE_S, 'first', 'firstSceneS');
    if (f.worldMovesS != null) add('door', 'world-moves', 'The world first moves', `${clock(f.worldMovesS)} in`, `within ${clock(EVAL_WORLD_MOVES_S)}`, f.worldMovesS <= EVAL_WORLD_MOVES_S, 'first');
    add('door', 'reading-share', 'Share of the time spent reading', pct(f.readingShare), `at most ${pct(EVAL_READING_SHARE)}`, f.readingShare <= EVAL_READING_SHARE, 'first');
    add('door', 'longest-wait', 'Longest wait with nothing to do', `${num(f.longestWaitS)} s`, `at most ${EVAL_LONGEST_WAIT_S} s`, f.longestWaitS <= EVAL_LONGEST_WAIT_S, 'first', 'firstTenLongestWaitS');
    add('door', 'trips', 'Things a player would trip on', `${num(f.checks?.problems?.length ?? 0)}`, 'none', (f.checks?.problems?.length ?? 0) === 0, 'first', 'firstTenProblems');
  }

  // Would they keep playing
  const judged = (D.builds ?? []).filter(b => VERDICTS[b.verdict]);
  const lastJudged = judged.at(-1);
  add('verdict', 'christian-verdict', lastJudged ? `Christian, build ${lastJudged.build}` : 'Christian, latest build he played', lastJudged ? VERDICTS[lastJudged.verdict].label : 'not written down yet', 'leaning yes or better', lastJudged ? VERDICTS[lastJudged.verdict].score >= EVAL_AGENT_VERDICT : BY_EYE, 'builds');
  const round = (D.agents ?? []).at(-1);
  if (round) { const score = mean(round.players.map(p => VERDICTS[p.verdict]?.score).filter(Number.isFinite)); add('verdict', 'agent-verdict', `Agent players, round ${round.round} (build ${round.build}, ${daysAgo(round.date)})`, `${num(score, 1)} of 4`, `at least ${EVAL_AGENT_VERDICT} (leaning yes)`, score >= EVAL_AGENT_VERDICT, 'agents', 'agentVerdict'); }

  // The engine keeps up
  if (D.repeat) {
    add('engine', 'same-seed', 'Same seed, same world', D.repeat.same ? 'yes' : 'no', 'yes', D.repeat.same === true, 'dice');
    add('engine', 'tick-cost', 'One tick costs', `${num(mean(D.repeat.avgMs))} ms`, `at most ${EVAL_TICK_MS} ms`, mean(D.repeat.avgMs) <= EVAL_TICK_MS, 'speed', 'tickMs');
  }
  const heavy = D.ci?.heavy;
  if (heavy?.last?.length) { const okN = heavy.last.filter(r => r.ok).length; add('engine', 'nightly-tests', 'Nightly long tests that passed', `${okN} of the last ${heavy.last.length}`, 'the latest one', heavy.last[0].ok === true, 'tech'); }
  return rows;
}

if (typeof globalThis !== 'undefined') globalThis.threadbearerScorecard = { computeEvals, FEELS, VERDICTS, BY_EYE };
