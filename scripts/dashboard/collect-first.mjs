// The first ten minutes, read from a real played run.
//
//   node scripts/dashboard/collect-first.mjs --out .cache/dashboard/first.json
//
// Runs `scripts/play-run.mjs` from the front door for a few hundred ticks (a real
// browser pressing the real buttons), then lays what the run read on a clock a
// person would feel: the world runs one tick a second at 1x, and prose is read at
// READING_WORDS_PER_MINUTE. Everything before TEN_MINUTES_S on that clock is "the
// first ten minutes". Fail-soft: a run that broke still writes what it saw.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { checkTranscript } from '../lib/play-transcript-checks.mjs';

/** Ticks played. The first run measured 36 ticks of world time inside ten minutes, the rest was reading; this leaves room for a much leaner opening. */
const DEFAULT_TICKS = 180;
/** The game clock at 1x speed (`useSimulation`: 1000 ms / speed). */
const SECONDS_PER_TICK = 1;
/** A comfortable reading pace for prose on a screen. */
const READING_WORDS_PER_MINUTE = 220;
/** A press costs a moment even with nothing to read. */
const SECONDS_PER_PRESS = 2;
const TEN_MINUTES_S = 600;
const WALL_CLOCK_MINUTES = 25;
const MAX_RUNS = 3;
const EXCERPT_CHARS = 260;
/** Event kinds where the game stopped and showed the player something. */
const STOP_KINDS = new Set(['opening', 'remembering', 'scene', 'choice', 'moment', 'aftermath', 'ending']);
/** Event kinds where the player picked something. */
const DECISION_KINDS = new Set(['opening', 'remembering', 'scene', 'choice']);

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const OUT = path.resolve(arg('out', '.cache/dashboard/first.json'));
const TICKS = Number(arg('ticks', DEFAULT_TICKS));
const REUSE = process.argv.includes('--reuse');
const EVENTS = path.resolve('.cache/play-run/events.json');

const words = (text) => (text ? text.split(/\s+/).filter(Boolean).length : 0);

function runPlay() {
  return new Promise((resolve) => {
    const child = spawn('node', ['scripts/play-run.mjs'], {
      env: { ...process.env, PLAY_RUN_TICKS: String(TICKS), PLAY_RUN_MINUTES: String(WALL_CLOCK_MINUTES) },
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    child.on('exit', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });
}

/** Puts every event on the felt clock: ticks passed plus everything read so far. */
export function layOnClock(events) {
  const rows = [];
  let tick = 0;
  let readS = 0;
  for (const e of events) {
    if (e.kind === 'pace') {
      tick = e.tick ?? tick;
      continue;
    }
    if (e.kind === 'season') continue;
    const count = words(e.text) + words(e.title) + words(e.result) + (e.cards ?? []).reduce((n, c) => n + words(c), 0);
    const atS = Math.round(tick * SECONDS_PER_TICK + readS);
    const isStop = STOP_KINDS.has(e.kind);
    if (isStop) readS += (count / READING_WORDS_PER_MINUTE) * 60 + SECONDS_PER_PRESS;
    rows.push({
      kind: e.kind,
      date: e.date ?? '',
      title: e.title ?? '',
      tick,
      atS,
      words: isStop ? count : 0,
      cards: e.cards?.length ?? 0,
      played: e.played ?? null,
      result: (e.result ?? '').slice(0, EXCERPT_CHARS),
      text: (e.text ?? '').slice(0, EXCERPT_CHARS),
    });
  }
  return { rows, endS: Math.round(tick * SECONDS_PER_TICK + readS), ticks: tick };
}

export function summarise(events) {
  const { rows, endS, ticks } = layOnClock(events);
  const early = rows.filter((r) => r.atS <= TEN_MINUTES_S);
  const stops = early.filter((r) => STOP_KINDS.has(r.kind));
  const first = (pick) => early.find(pick)?.atS ?? null;
  const opening = early.filter((r) => r.kind === 'opening' && r.tick === 0);
  const openingS = Math.round(opening.reduce((s, r) => s + (r.words / READING_WORDS_PER_MINUTE) * 60 + SECONDS_PER_PRESS, 0));
  let longestWaitS = 0;
  let longestWaitAfter = '';
  for (let i = 1; i < stops.length; i += 1) {
    const gap = (stops[i].tick - stops[i - 1].tick) * SECONDS_PER_TICK;
    if (gap > longestWaitS) {
      longestWaitS = gap;
      longestWaitAfter = stops[i - 1].title || stops[i - 1].kind;
    }
  }
  const wordsRead = stops.reduce((s, r) => s + r.words, 0);
  const readingS = Math.round((wordsRead / READING_WORDS_PER_MINUTE) * 60);
  const scenes = early.filter((r) => r.kind === 'scene');
  const byKind = {};
  for (const r of early) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
  const paces = events.filter((e) => e.kind === 'pace').map((e) => Number(e.text)).filter(Number.isFinite);
  return {
    coveredS: Math.min(endS, TEN_MINUTES_S),
    reachedTenMinutes: endS >= TEN_MINUTES_S,
    ticksPlayed: ticks,
    opening: { steps: opening.length, words: opening.reduce((s, r) => s + r.words, 0), seconds: openingS },
    worldMovesS: first((r) => r.tick > 0),
    ticksInTenMinutes: early.length ? early[early.length - 1].tick : 0,
    firstSceneS: first((r) => r.kind === 'scene'),
    firstCardPlayedS: first((r) => r.kind === 'scene' && r.played),
    firstAftermathS: first((r) => r.kind === 'aftermath'),
    stops: stops.length,
    decisions: early.filter((r) => DECISION_KINDS.has(r.kind) && r.played).length,
    scenes: scenes.length,
    scenesWithCards: scenes.filter((r) => r.cards > 0).length,
    scenesPlayedACard: scenes.filter((r) => r.played).length,
    differentScenes: new Set(scenes.map((r) => r.title)).size,
    wordsRead,
    readingShare: endS > 0 ? Number((readingS / Math.min(endS, TEN_MINUTES_S)).toFixed(3)) : 0,
    longestWaitS,
    longestWaitAfter,
    byKind,
    stuck: byKind.stuck ?? 0,
    errors: byKind.error ?? 0,
    deadButtons: byKind['dead-button'] ?? 0,
    msPerTick: paces.length ? Math.round(paces.reduce((a, b) => a + b, 0) / paces.length) : null,
    timeline: early,
  };
}

function thrownOut() {
  try {
    return JSON.parse(readFileSync(EVENTS, 'utf8')).some((e) => (e.kind === 'stuck' && /opening did not reach the map/.test(e.text)) || (e.kind === 'error' && /Game not loaded/.test(e.text)));
  } catch {
    return true;
  }
}

async function main() {
  const started = Date.now();
  let exitCode = null;
  if (!REUSE) {
    // A cold dev server re-bundles newly met dependencies and reloads the page, which
    // throws the run back to the title screen. Each run warms it further, so a run that
    // was thrown out is played again, up to MAX_RUNS times.
    for (let attempt = 1; attempt <= MAX_RUNS; attempt += 1) {
      exitCode = await runPlay();
      if (!thrownOut()) break;
      console.log(`run ${attempt} was thrown back to the title screen (cold dev server)`);
    }
  }
  const out = {
    assumptions: { secondsPerTick: SECONDS_PER_TICK, readingWordsPerMinute: READING_WORDS_PER_MINUTE, secondsPerPress: SECONDS_PER_PRESS, tenMinutesS: TEN_MINUTES_S },
    ticksAsked: TICKS,
    playRunExit: exitCode,
    seconds: Math.round((Date.now() - started) / 1000),
  };
  if (!existsSync(EVENTS)) {
    out.problem = 'the play run wrote no events';
  } else {
    try {
      const events = JSON.parse(readFileSync(EVENTS, 'utf8'));
      const report = checkTranscript(events);
      // A short run is not expected to reach an ending, so that one line is not a finding here.
      out.checks = { summary: report.summary, problems: report.problems.filter((p) => !/no ending after/.test(p)) };
      Object.assign(out, summarise(events));
    } catch (error) {
      out.problem = error instanceof Error ? error.message : String(error);
    }
  }
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out));
  console.log(`first ten minutes: ${out.stops ?? 0} stops, ${out.scenes ?? 0} scenes, ${out.wordsRead ?? 0} words, ${out.checks?.problems.length ?? '?'} problems → ${OUT}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
