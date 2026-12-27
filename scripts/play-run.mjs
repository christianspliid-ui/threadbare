// Plays a whole age with the real buttons and writes down what a player would read.
//
//   npm run play:run                 from the front door until the age ends
//   PLAY_RUN_SEEDED=1 npm run play:run    skip the opening: the same seeded world every time
//   PLAY_RUN_TICKS=200 npm run play:run   stop after 200 ticks
//   PLAY_RUN_MORTAL=1 npm run play:run    reach for the second of the three opening mortals
//
// It starts the dev server, walks the opening, lets the clock run, and every
// time the game stops for the player it presses a real button: a card and Commit
// in a scene, a line in a dream, Acknowledge on a moment. Everything it read goes
// into `.cache/play-run/transcript.md`, with a screenshot per season.
//
// Then it checks the transcript and exits non-zero if a player would have hit:
//   - the same scene text twice in one run,
//   - a name that leaked a code key or an unfilled slot,
//   - a stop it could not get past,
//   - a page error.
//
// The checks live in `scripts/lib/play-transcript-checks.mjs` so they can be unit tested.

import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { checkTranscript } from './lib/play-transcript-checks.mjs';

const PORT = Number(process.env.PLAY_RUN_PORT ?? 5198);
/** An age ends near tick 850; the margin lets a slow doom still finish. */
const MAX_TICKS = Number(process.env.PLAY_RUN_TICKS ?? 1000);
/** A short run asked for by hand is not expected to reach the ending. */
const EXPECT_ENDING = process.env.PLAY_RUN_TICKS === undefined;
/** Ticks per clock advance. Small enough that a scene is met close to when it opened. */
const TICKS_PER_STEP = process.env.PLAY_RUN_TRACES ? 2 : 18;
/** Stay silent on every Nth scene step, so both "played" and "silent" results are read. */
const SILENT_EVERY = 3;
/** Looks at a held clock this many times before trying the fallbacks, then gives up. */
const HOLD_TRIES_BEFORE_FALLBACK = 3;
const HOLD_TRIES_BEFORE_STOP = 8;
/** Tick batches in a row that leave the world tick where it was before the run stops and names the holder. */
const STALLS_BEFORE_STOP = 5;
const BOOT_TIMEOUT_MS = 120_000;
/** Waits of three seconds each a blank opening screen gets before the run calls it stuck. */
const OPENING_BLANK_WAITS = 40;
/** A step that asks for the player this many times is not moving on. */
const SAME_STEP_ASKS_BEFORE_STOP = 3;
/** A Continue or Acknowledge pressed this many times on the same words did nothing: stop and say so. */
const SAME_PASS_ALONG_BEFORE_STOP = 12;
/** This many turns of the player's loop with no world time passing means something holds the game: stop and say what. */
const LOOPS_WITHOUT_TIME_BEFORE_STOP = 150;
const WALL_CLOCK_LIMIT_MS = Number(process.env.PLAY_RUN_MINUTES ?? 45) * 60_000;
/** Enters through the title screen and the opening, as a player does. `PLAY_RUN_SEEDED=1` starts in a seeded game instead. */
const FRONT_DOOR = process.env.PLAY_RUN_SEEDED !== '1';
const OPENING_MAX_STEPS = 20;
/** Which of the three opening mortals to reach for (0, 1 or 2). `PLAY_RUN_MORTAL=1 npm run play:run` takes the second. */
const MORTAL = ['0', '1', '2'].includes(process.env.PLAY_RUN_MORTAL ?? '') ? process.env.PLAY_RUN_MORTAL : '0';
const OPENING_OPTION = new RegExp(`^(origin-origin|drive-drive|hunger-|sensing-candidate-${MORTAL}$)`);
const OPENING_ADVANCE = /(-continue|-confirm|^ascend-button)$/;
/** Tried in order while the clock is held by the meeting. */
const MEETING_PRESSES = [`^sensing-candidate-${MORTAL}$`, '^dilemma-choice-', '^spark-vision-0$', '^formative-fate-continue$', '^bond-reveal-continue$'];
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('.cache/play-run');

/** Buttons that only move things along. First match wins. */
const PASS_ALONG = ['Acknowledge', 'Let the world turn', 'Go on', 'Continue', 'Take the Seat', 'Reach Down', 'Let them walk', 'Reach for them', 'Return to the world'];
const SOFT_EXITS = /^(Let it be|Let the dream fade|Walk away|Close|Later|Not now|Decline|Leave|Done|Begin|Accept|Yes|Ok)/i;
const IGNORED_CONSOLE = [/Failed to load resource/i, /net::ERR_/i, /sentry/i];

/** @type {import('./lib/play-transcript-checks.mjs').PlayEvent[]} */
const events = [];
/** One line per sample of `__DEBUG.getCompanionOfferStatus()`, written to offer-status.log. */
const offerStatusLog = [];
const OFFER_STATUS_EVERY_TICKS = 30;
const record = (kind, fields) => events.push({ kind, ...fields });
const oneLine = (text, max = 900) => (text ?? '').replace(/\s*\n+\s*/g, ' / ').trim().slice(0, max);

/** Everything the script needs to know about the screen, read in one round trip. */
const readScreen = (page) =>
  page.evaluate(() => {
    const seen = (id) => {
      const node = document.querySelector(`[data-testid="${id}"]`);
      return node && node.offsetParent ? node.innerText : null;
    };
    const buttons = [...document.querySelectorAll('button')]
      .filter((b) => b.offsetParent && !b.disabled)
      .map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim())
      .filter(Boolean);
    const cardParts = /nudge-card-(art|keyword|cost|provenance|odds|channel|row|lean|title|name|desc)/;
    const cards = [...document.querySelectorAll('[data-testid^="nudge-card-"]')]
      .filter((n) => n.offsetParent && !cardParts.test(n.getAttribute('data-testid')))
      .map((n) => ({ id: n.getAttribute('data-testid'), text: n.innerText.replace(/\n+/g, ' | ') }));
    return {
      date: seen('time-date'),
      held: seen('clock-held-status'),
      needsYou: seen('needs-you-pill'),
      commit: seen('nudge-commit'),
      title: seen('veil-title'),
      followsFrom: seen('veil-follows-from'),
      prose: seen('veil-scene-prose'),
      content: seen('veil-content-column'),
      toast: seen('toast-stack'),
      twilight: seen('age-twilight'),
      buttons,
      cards,
      tail: document.body.innerText.slice(-1500),
    };
  });

/** Clicks through the DOM: transitions stall in a headless browser and Playwright waits on them. */
const clickTestId = (page, id) =>
  page.evaluate((testId) => {
    const node = document.querySelector(`[data-testid="${testId}"]`);
    if (!node) return false;
    node.click();
    return true;
  }, id);

const clickButton = (page, label) =>
  page.evaluate((wanted) => {
    const hits = [...document.querySelectorAll('button')].filter(
      (b) => b.offsetParent && !b.disabled && (b.innerText || '').trim().toLowerCase().startsWith(wanted.toLowerCase()),
    );
    if (hits.length === 0) return false;
    hits[hits.length - 1].click();
    return true;
  }, label);

/**
 * `PLAY_RUN_TRACES=encounter_seed_planted,encounter_seed_triggered` saves those engine
 * traces to `.cache/play-run/traces.json`. The engine keeps traces in a short ring, so
 * the run then advances two ticks at a time and reads the ring after each step.
 */
const TRACE_CATEGORIES = (process.env.PLAY_RUN_TRACES ?? '').split(',').filter(Boolean);
const collectedTraces = new Map();
/** At most this many screen pictures per run, one per distinct screen. */
const MAX_SCREEN_SHOTS = 60;
/** The bare map is pictured before each clock advance until this many ticks have run. */
const MAP_SHOTS_UNTIL_TICK = Number(process.env.PLAY_RUN_MAP_SHOTS ?? 120);
/** Pictures of the map's offered moves are kept for this many times that stretch. */
const MOVE_SHOTS_STRETCH = 3;
const shotKeys = new Set();

/**
 * A picture of a screen the player meets, the first time each one is met:
 * `.cache/play-run/screens/NN-kind-title.png`. Looking at these is how the director
 * judges the interface without playing by hand.
 */
const SCREEN_SHOT_SETTLE_MS = 900;
async function shot(page, kind, title) {
  const slug = String(title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const key = `${kind}-${slug}`;
  if (shotKeys.has(key) || shotKeys.size >= MAX_SCREEN_SHOTS) return;
  shotKeys.add(key);
  const dir = path.join(OUT_DIR, 'screens');
  mkdirSync(dir, { recursive: true });
  const file = `${String(shotKeys.size).padStart(2, '0')}-${key}.png`;
  // Let entrance fades finish, so the picture shows what the player reads, not a half-drawn screen.
  await page.waitForTimeout(SCREEN_SHOT_SETTLE_MS);
  await page.screenshot({ path: path.join(dir, file), timeout: 20_000, animations: 'disabled' }).catch(() => {});
}

async function collectTraces(page) {
  if (TRACE_CATEGORIES.length === 0) return;
  const traces = await page
    .evaluate(async (categories) => (await window.__DEBUG.getTraces()).filter((t) => categories.includes(t.category)), TRACE_CATEGORIES)
    .catch(() => []);
  for (const t of traces) collectedTraces.set(`${t.tick}|${t.category}|${t.summary}`, t);
}

async function waitForServer() {
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`dev server did not answer on ${BASE}`);
}

/**
 * The opening, from New World to Ascend: at each step take the first offered
 * memory, then the step's own Continue. Stops when the map's clock appears.
 */
async function walkOpening(page) {
  await clickButton(page, 'New World');
  let lastOptions = '';
  let blankWaits = 0;
  for (let step = 0; step < OPENING_MAX_STEPS; step += 1) {
    await page.waitForTimeout(3000);
    const seen = await page.evaluate(() => ({
      onMap: Boolean(document.querySelector('[data-testid="time-date"]')?.offsetParent),
      text: document.body.innerText,
      ids: [...document.querySelectorAll('button[data-testid]')]
        .filter((b) => b.offsetParent && !b.disabled)
        .map((b) => b.getAttribute('data-testid')),
    }));
    if (seen.onMap) return;
    const options = seen.ids.filter((id) => OPENING_OPTION.test(id));
    const advance = seen.ids.find((id) => OPENING_ADVANCE.test(id));
    const pick = options.length > 0 && options.join('|') !== lastOptions ? options[0] : (advance ?? options[0]);
    await shot(page, 'opening', (options[0] ?? advance ?? `step-${step}`).replace(/-?\d+$/, ''));
    record('opening', { date: 'the opening', text: oneLine(seen.text, 1200), played: pick ?? null });
    // A cold dev server can take a minute to compile the opening's first screen:
    // a blank page is waited out, not read as a dead end.
    if (!pick && blankWaits < OPENING_BLANK_WAITS) { blankWaits += 1; step -= 1; continue; }
    if (!pick) break;
    lastOptions = options.join('|');
    await clickTestId(page, pick);
  }
  record('stuck', { date: 'the opening', text: 'the opening did not reach the map' });
}

let lastLessonsLine = '';
async function play(page) {
  const startedAt = Date.now();
  let ticks = 0;
  let lastWorldTick = null;
  let stalls = 0;
  let sceneSteps = 0;
  let holdTries = 0;
  let lastDate = '';
  let lastToast = '';
  let seasons = 0;
  let lastChoiceKey = '';
  let lastChoice = '';
  let choiceTries = 0;
  let lastMeetingPress = '';
  let lastRemembering = '';
  const stepAsks = new Map();
  let lastPassKey = '';
  let loopsWithoutTime = 0;
  let ticksAtLastLoop = -1;
  let passRepeats = 0;
  let movesTakenAtChapter = 0;

  while (ticks < MAX_TICKS) {
    if (Date.now() - startedAt > WALL_CLOCK_LIMIT_MS) {
      record('stuck', { date: lastDate, text: `ran out of time after ${ticks} ticks` });
      return;
    }
    const screen = await readScreen(page);
    const date = screen.date ?? lastDate;

    loopsWithoutTime = ticks === ticksAtLastLoop ? loopsWithoutTime + 1 : 0;
    ticksAtLastLoop = ticks;
    if (loopsWithoutTime >= LOOPS_WITHOUT_TIME_BEFORE_STOP) {
      const why = await page
        .evaluate(async () => ({
          holds: await window.__DEBUG.getPlayerHolds?.(),
          clock: await window.__DEBUG.getClockHold?.(),
          interrupts: await window.__DEBUG.getInterruptState?.(),
        }))
        .catch((error) => ({ error: String(error) }));
      record('stuck', {
        date,
        title: oneLine(screen.held ?? '', 120),
        text: `no world time in ${LOOPS_WITHOUT_TIME_BEFORE_STOP} turns of the player / buttons: ${screen.buttons.slice(-14).join(' ; ')} / ${JSON.stringify(why).slice(0, 3000)} / ${oneLine(screen.tail.slice(-600))}`,
      });
      await page.screenshot({ path: path.join(OUT_DIR, 'stuck.png'), timeout: 20_000 }).catch(() => {});
      return;
    }

    if (screen.toast && screen.toast !== lastToast) {
      lastToast = screen.toast;
      record('notice', { date, text: oneLine(screen.toast, 400) });
    }
    if (screen.date && screen.date !== lastDate) {
      lastDate = screen.date;
      seasons += 1;
      record('season', { date, text: `tick ${ticks}` });
      writeTranscript();
      await page
        .screenshot({ path: path.join(OUT_DIR, `season-${String(seasons).padStart(2, '0')}.png`), timeout: 20_000 })
        .catch(() => {});
    }

    // The age is over: read both ending screens and stop.
    if (screen.twilight) {
      record('ending', { date, title: 'The age ends', text: oneLine(screen.twilight, 3000) });
      await page.screenshot({ path: path.join(OUT_DIR, 'ending-1.png'), timeout: 20_000 }).catch(() => {});
      if (await clickTestId(page, 'age-twilight-continue')) {
        await page.waitForTimeout(2500);
        const after = await page.evaluate(() => document.body.innerText);
        record('ending', { date, title: 'After the age', text: oneLine(after, 3000) });
        await page.screenshot({ path: path.join(OUT_DIR, 'ending-2.png'), timeout: 20_000 }).catch(() => {});
      }
      return;
    }

    const held = Boolean(screen.held && /held by/.test(screen.held));
    if (!held) holdTries = 0;

    // The look at the world after the bond: read each page, then go on.
    const worldIntro = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="world-intro"]');
      if (!root || !root.offsetParent) return null;
      return { key: root.getAttribute('data-world-intro-page'), text: root.innerText };
    });
    if (worldIntro) {
      await shot(page, 'world-intro', worldIntro.key ?? 'page');
      record('opening', { date, title: 'the world', text: oneLine(worldIntro.text, 1200), played: null });
      if (!(await clickTestId(page, 'world-intro-continue'))) await clickTestId(page, 'world-intro-done');
      await page.waitForTimeout(1200);
      continue;
    }

    // A memory of the god's own comes back: take the first one offered, then its Continue.
    const remembering = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="remembering"]');
      if (!root || !root.offsetParent) return null;
      return {
        piece: root.getAttribute('data-remembering-piece'),
        text: root.innerText,
        ids: [...root.querySelectorAll('button[data-testid]')]
          .filter((b) => b.offsetParent && !b.disabled)
          .map((b) => b.getAttribute('data-testid')),
      };
    });
    if (remembering) {
      const options = remembering.ids.filter((id) => OPENING_OPTION.test(id));
      const advance = remembering.ids.find((id) => OPENING_ADVANCE.test(id));
      const key = `${remembering.piece}|${options.join('|')}`;
      const pick = options.length > 0 && key !== lastRemembering ? options[0] : (advance ?? options[0]);
      if (key !== lastRemembering) {
        await shot(page, 'remembering', remembering.piece ?? 'memory');
        record('remembering', { date, title: remembering.piece, text: oneLine(remembering.text, 1200), played: pick ?? null });
      }
      lastRemembering = key;
      if (pick) await clickTestId(page, pick);
      await page.waitForTimeout(1500);
      continue;
    }

    // A scene step: play a card on most, stay silent on some.
    if (screen.commit) {
      holdTries = 0;
      sceneSteps += 1;
      // The same step asked for a third time means a commit did not move it on: say
      // what holds it and stop, instead of pressing the button until time runs out.
      const stepKey = `${screen.title}|${(screen.prose ?? '').slice(0, 120)}`;
      stepAsks.set(stepKey, (stepAsks.get(stepKey) ?? 0) + 1);
      if (stepAsks.get(stepKey) >= SAME_STEP_ASKS_BEFORE_STOP) {
        const why = await page
          .evaluate(async () => ({
            holds: await window.__DEBUG.getPlayerHolds?.(),
            clock: await window.__DEBUG.getClockHold?.(),
            interrupts: await window.__DEBUG.getInterruptState?.(),
          }))
          .catch((error) => ({ error: String(error) }));
        record('stuck', {
          date,
          title: oneLine(screen.title, 120),
          text: `the same step asked ${SAME_STEP_ASKS_BEFORE_STOP} times / ${JSON.stringify(why).slice(0, 3000)}`,
        });
        await page.screenshot({ path: path.join(OUT_DIR, 'stuck.png'), timeout: 20_000 }).catch(() => {});
        return;
      }
      await shot(page, 'scene', oneLine(screen.title, 60).replace(/\s*Waits for you$/, ''));
      let played = null;
      if (sceneSteps % SILENT_EVERY !== 0 && screen.cards.length > 0) {
        const pick = screen.cards.find((c) => /Leans/.test(c.text)) ?? screen.cards[sceneSteps % screen.cards.length];
        await clickTestId(page, pick.id);
        played = oneLine(pick.text, 120);
        await page.waitForTimeout(600);
      }
      await clickTestId(page, 'nudge-commit');
      await page.waitForTimeout(2500);
      const after = await readScreen(page);
      record('scene', {
        date,
        title: oneLine(screen.title, 200).replace(/\s*Waits for you$/, ''),
        text: oneLine(screen.prose ?? screen.content, 1500),
        followsFrom: screen.followsFrom ? oneLine(screen.followsFrom, 300) : undefined,
        cards: screen.cards.map((c) => oneLine(c.text, 90)),
        played,
        result: oneLine(after.content ?? after.tail, 600),
      });
      continue;
    }

    // Meeting the First: choose the first of three, answer the dilemma, choose what they become.
    if (held && /meeting The First/i.test(screen.held)) {
      await shot(page, 'meeting', `after-${lastMeetingPress ?? 'start'}`);
      const pressed = await page.evaluate((patterns) => {
        const nodes = [...document.querySelectorAll('[data-testid]')].filter((n) => n.offsetParent && !n.disabled);
        for (const source of patterns) {
          const hit = nodes.find((n) => new RegExp(source).test(n.getAttribute('data-testid')));
          if (hit) {
            const text = (hit.closest('[data-testid$="-stage"], [data-testid$="-beat"]') ?? hit).innerText;
            hit.click();
            return { id: hit.getAttribute('data-testid'), text };
          }
        }
        return null;
      }, MEETING_PRESSES);
      if (pressed && pressed.id !== lastMeetingPress) {
        lastMeetingPress = pressed.id;
        record('opening', { date, text: oneLine(pressed.text, 1200), played: pressed.id });
        await page.waitForTimeout(2500);
        continue;
      }
    }

    // The offer of new mortals: read who is offered, bind the first the god can pay for.
    const offerCards = page.locator('[data-testid="companion-cards"]').first();
    if (await offerCards.isVisible().catch(() => false)) {
      const text = oneLine(await offerCards.innerText().catch(() => ''), 1800);
      await shot(page, 'moment', 'who-else-will-you-bind');
      const bind = page.locator('[data-testid="companion-bind"]:not([disabled])').first();
      const canBind = await bind.isVisible().catch(() => false);
      const played = canBind ? oneLine(await bind.innerText().catch(() => 'Bind'), 60) : 'Let them go their own way';
      record('moment', { date, title: 'Who else will you bind?', text, played });
      if (canBind) await bind.click().catch(() => {});
      else await clickTestId(page, 'companion-let-go');
      await page.waitForTimeout(2000);
      continue;
    }

    const passAlong = PASS_ALONG.find((label) => screen.buttons.some((b) => b.toLowerCase().startsWith(label.toLowerCase())));
    if (passAlong) {
      // The same button under the same words again means the press did nothing: say what
      // holds it and stop, instead of pressing until the time runs out (2026-12-21).
      // The screen's tail holds notices that come and go, so the key is what holds the clock.
      const passKey = `${passAlong}|${date}|${oneLine(screen.held ?? '', 120)}|${oneLine(screen.content ?? '', 200)}`;
      passRepeats = passKey === lastPassKey ? passRepeats + 1 : 0;
      lastPassKey = passKey;
      if (passRepeats >= SAME_PASS_ALONG_BEFORE_STOP) {
        const why = await page
          .evaluate(async () => ({
            holds: await window.__DEBUG.getPlayerHolds?.(),
            clock: await window.__DEBUG.getClockHold?.(),
            interrupts: await window.__DEBUG.getInterruptState?.(),
          }))
          .catch((error) => ({ error: String(error) }));
        record('stuck', {
          date,
          title: oneLine(screen.held ?? '', 120),
          text: `"${passAlong}" pressed ${SAME_PASS_ALONG_BEFORE_STOP} times and the screen did not change / ${JSON.stringify(why).slice(0, 3000)}`,
        });
        await page.screenshot({ path: path.join(OUT_DIR, 'stuck.png'), timeout: 20_000 }).catch(() => {});
        return;
      }
      await shot(page, passAlong === 'Continue' ? 'aftermath' : 'moment', oneLine(screen.content ?? screen.tail.slice(-80), 50));
      if (passAlong === 'Acknowledge') record('moment', { date, text: oneLine(screen.tail.slice(-500)) });
      if (passAlong === 'Continue' && screen.content) record('aftermath', { date, text: oneLine(screen.content, 600) });
      // A won story offers three cards: take the first before going on (2026-12-18).
      const offered = page.locator('[data-testid="card-offer"][data-card-offer-taken=""] [data-card-offer-state="open"]').first();
      if (passAlong === 'Continue' && await offered.isVisible().catch(() => false)) {
        const name = await offered.getAttribute('aria-label').catch(() => null);
        await offered.click().catch(() => {});
        record('card-won', { date, text: oneLine(name ?? 'a card', 80) });
        await page.waitForTimeout(500);
      }
      await clickButton(page, passAlong);
      await page.waitForTimeout(1500);
      continue;
    }

    // Only while nothing holds the clock: with a gift already open, this branch's Escape
    // put the gift back behind the pill and its row opened it again, forever. Seen when
    // a named pause kept the pill lit beside The Wellspring after the Call (2026-12-21).
    if (screen.needsYou && !held) {
      await page.locator('[data-testid="needs-you-pill"] button').first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(600);
      // A waiting gift or offer is a row of its own; press it as a player would. A row
      // that reads "after this" waits on another moment and cannot be opened yet.
      const beatRow = page.locator('[data-needs-you-row="beat_offer"]').first();
      const rowText = await beatRow.innerText({ timeout: 1000 }).catch(() => '');
      if (rowText && !/after this/i.test(rowText)) {
        await beatRow.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(2000);
        // A gift is how a lesson is told: keep a picture of each as it opens.
        await shot(page, 'gift', oneLine(rowText, 50));
        continue;
      }
      if (await clickButton(page, 'Open')) {
        await page.waitForTimeout(2000);
        continue;
      }
      await page.keyboard.press('Escape').catch(() => {});
    }

    if (held) {
      holdTries += 1;
      if (holdTries < HOLD_TRIES_BEFORE_FALLBACK) {
        await page.waitForTimeout(1500);
        continue;
      }
      // A dream, a vision or a dilemma: its options are buttons with a quoted line.
      const choices = screen.buttons.filter((b) => /\n["“]/.test(b));
      if (choices.length > 0 && choiceTries < choices.length * 2) {
        // Same options as last time means the last press did nothing: try the next one.
        const key = choices.join('|');
        if (key === lastChoiceKey) {
          record('dead-button', { date, title: oneLine(screen.held, 120), text: oneLine(lastChoice, 200) });
          choiceTries += 1;
        } else {
          lastChoiceKey = key;
          choiceTries = 0;
          await shot(page, 'choice', oneLine(screen.held, 60));
          record('choice', { date, title: oneLine(screen.held, 120), text: oneLine(screen.tail.slice(-900)) });
        }
        lastChoice = choices[choiceTries % choices.length];
        events[events.length - 1].played = oneLine(lastChoice, 200);
        await clickButton(page, lastChoice.split('\n')[0]);
        await page.waitForTimeout(600);
        // The Ordeal is armed by a pick and fired by its own button.
        await clickTestId(page, 'ordeal-commit');
        await page.waitForTimeout(2000);
        holdTries = HOLD_TRIES_BEFORE_FALLBACK - 1;
        continue;
      }
      const soft = screen.buttons.find((b) => SOFT_EXITS.test(b));
      if (soft && holdTries < HOLD_TRIES_BEFORE_STOP) {
        record('moment', { date, title: oneLine(screen.held, 120), text: oneLine(screen.tail.slice(-700)), played: oneLine(soft, 100) });
        await clickButton(page, soft.split('\n')[0]);
        await page.waitForTimeout(1500);
        continue;
      }
      if (holdTries < HOLD_TRIES_BEFORE_STOP) {
        await page.evaluate(() => window.__DEBUG.dismissBeats?.()).catch(() => {});
        await page.waitForTimeout(1500);
        continue;
      }
      record('stuck', { date, title: oneLine(screen.held, 120), text: `buttons: ${screen.buttons.slice(-14).join(' ; ')} / ${oneLine(screen.tail.slice(-900))}` });
      await page.screenshot({ path: path.join(OUT_DIR, 'stuck.png'), timeout: 20_000 }).catch(() => {});
      return;
    }

    // World time is about to pass, so any step asked again after this is a new ask.
    stepAsks.clear();
    // The bare map between stories, through the first stretch: what a new player lands on.
    if (ticks < MAP_SHOTS_UNTIL_TICK) await shot(page, 'map', `tick-${ticks}`);
    // The god's move (2026-12-27): once for each story a held mortal closes, press the first
    // mark the map offers (the one the clock is held for, when there is one) and its cast
    // button, as a player who answers the map would. Agent players never used the map.
    {
      const open = await page.evaluate(async () => {
        const m = await window.__DEBUG.getGodMoves?.();
        const mark = document.querySelector('[data-god-move][data-asked]') ?? document.querySelector('[data-god-move]');
        const towns = (m?.claimNearby ?? []).filter((c) => c.state !== 'not_a_target').map((c) => `${c.name} ${c.away} away: ${c.state}${c.reason ? ` (${c.reason})` : ''}`);
        return { chapters: m?.closedHeldChapters ?? 0, found: m?.found ?? 0, at: m?.presence ? `${m.presence.col},${m.presence.row}` : '?', towns, mark: mark?.getAttribute('data-god-move') ?? null, label: mark?.getAttribute('aria-label') ?? null, asked: mark?.hasAttribute('data-asked') ?? false };
      }).catch(() => null);
      if (open && open.mark && open.chapters > movesTakenAtChapter) {
        movesTakenAtChapter = open.chapters;
        if (ticks < MAP_SHOTS_UNTIL_TICK * MOVE_SHOTS_STRETCH) await shot(page, 'move', open.mark);
        const markEl = page.locator(`[data-god-move="${open.mark}"]`);
        const face = await markEl.evaluate(el => `${el.getAttribute('data-move-kind')} "${(el.textContent ?? '').trim()}" ${Math.round(el.getBoundingClientRect().x)},${Math.round(el.getBoundingClientRect().y)} of ${document.querySelectorAll('[data-god-move]').length}`).catch(() => 'gone');
        const pressed = await markEl.click({ timeout: 5000 }).then(() => 'pressed', err => `press failed: ${String(err?.message ?? err).split('\n')[0]}`);
        await page.waitForTimeout(500);
        const cast = page.locator('[data-armed-cast]');
        const castLine = (await cast.count()) > 0 ? oneLine((await cast.first().innerText().catch(() => '')) ?? '', 80) : '';
        if (castLine) await cast.first().click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(500);
        // A cast that was refused leaves the card armed: put it down so the next scene is not opened over it.
        if ((await page.locator('[data-armed-cast]').count()) > 0) await page.keyboard.press('Escape').catch(() => {});
        record('move', { date, title: open.asked ? 'the game asked' : 'offered on the map', text: `${open.label ?? open.mark} (${open.found} open; presence at ${open.at}${open.towns.length ? `; claim card on ${open.towns.join(', ')}` : ''})`, played: castLine || (open.mark.startsWith('walk') ? 'walked' : 'no cast offered'), mark: `${face}; ${pressed}` });
      }
    }
    // The lessons (2026-12-22): one line whenever one opens or is done, so a transcript shows the order.
    {
      const lessons = await page.evaluate(async () => {
        const l = await window.__DEBUG.getLessons?.();
        const moveShown = [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Move' && b.offsetParent);
        return l ? `opened ${JSON.stringify(l.ledger.openedAt)} done ${JSON.stringify(l.ledger.doneAt)} cards ${l.cards.join(', ') || 'none'} · Move button ${moveShown ? 'shown' : 'hidden'}` : null;
      }).catch(() => null);
      if (lessons && lessons !== lastLessonsLine) { lastLessonsLine = lessons; record('lessons', { date, text: lessons }); }
    }
    const tickStarted = Date.now();
    const { error, worldTick } = await page.evaluate(async (n) => {
      try {
        const r = await window.__DEBUG.tick(n);
        return { error: r?.error ?? null, worldTick: r?.tick ?? null };
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e), worldTick: null };
      }
    }, TICKS_PER_STEP);
    if (error) record('error', { date, text: `tick threw: ${error}` });
    // A world that no longer moves: say who holds it, then stop rather than spin.
    if (worldTick !== null && worldTick === lastWorldTick) {
      stalls += 1;
      if (stalls >= STALLS_BEFORE_STOP) {
        const why = await page.evaluate(async () => ({
          clock: await window.__DEBUG.getClockHold?.(),
          interrupts: await window.__DEBUG.getInterruptState?.(),
        })).catch((e) => ({ failed: String(e) }));
        record('stuck', { date, title: 'the world stopped moving', text: `tick ${worldTick}: ${JSON.stringify(why).slice(0, 3000)}` });
        await page.screenshot({ path: path.join(OUT_DIR, 'stuck.png'), timeout: 20_000 }).catch(() => {});
        return;
      }
    } else {
      stalls = 0;
    }
    lastWorldTick = worldTick;
    await collectTraces(page);
    ticks += TICKS_PER_STEP;
    // Why the offer of new mortals has or has not come, sampled so a late offer can be explained.
    if (ticks % OFFER_STATUS_EVERY_TICKS < TICKS_PER_STEP) {
      const status = await page.evaluate(() => window.__DEBUG.getCompanionOfferStatus?.()).catch(() => null);
      if (status) offerStatusLog.push(JSON.stringify({ at: ticks, ...status }));
    }
    record('pace', { date, text: String(Math.round((Date.now() - tickStarted) / TICKS_PER_STEP)), tick: ticks });
    await page.waitForTimeout(150);
  }
  if (EXPECT_ENDING) record('stuck', { date: lastDate, text: `no ending after ${ticks} ticks` });
}

function writeTranscript() {
  const lines = ['# Play run transcript', ''];
  for (const e of events) {
    if (e.kind === 'pace') continue;
    if (e.kind === 'season') lines.push('', `## ${e.date} (${e.text})`, '');
    else if (e.kind === 'scene') {
      lines.push(`### Scene: ${e.title}`, '', ...(e.followsFrom ? [`- Follows from: ${e.followsFrom}`, ''] : []), e.text, '', `- Cards: ${e.cards.join(' || ')}`, `- Played: ${e.played ?? 'stayed silent'}`, `- Then: ${e.result}`, '');
    } else if (e.kind === 'ending') lines.push('', `## Ending: ${e.title}`, '', e.text, '');
    else lines.push(`- **${e.kind}**${e.title ? ` (${e.title})` : ''}: ${e.text}${e.played ? ` → chose: ${e.played}` : ''}`);
  }
  writeFileSync(path.join(OUT_DIR, 'transcript.md'), `${lines.join('\n')}\n`);
  writeFileSync(path.join(OUT_DIR, 'events.json'), JSON.stringify(events, null, 1));
  writeFileSync(path.join(OUT_DIR, 'offer-status.log'), `${offerStatusLog.join('\n')}\n`);
}

async function main() {
  let chromium;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.error('play-run needs Playwright: npm install --no-save playwright');
    process.exit(2);
  }
  mkdirSync(OUT_DIR, { recursive: true });
  // Last run's pictures would sit beside this run's under the same numbers.
  rmSync(path.join(OUT_DIR, 'screens'), { recursive: true, force: true });
  const server = spawn('npx', ['vite', '--port', String(PORT), '--host', '127.0.0.1', '--strictPort'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({
      args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (error) => record('error', { date: '', text: `page threw: ${error.message}` }));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) return;
      record('error', { date: '', text: `console error: ${text.slice(0, 300)}` });
    });
    if (FRONT_DOOR) {
      await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: BOOT_TIMEOUT_MS });
      await page.getByText('New World').first().waitFor({ timeout: BOOT_TIMEOUT_MS });
      await walkOpening(page);
      if (process.env.PLAY_RUN_TRACES) await page.evaluate(() => window.__DEBUG.enableTracing());
    } else {
      await page.goto(`${BASE}/?view=game&seeded&size=medium`, { waitUntil: 'domcontentloaded', timeout: BOOT_TIMEOUT_MS });
      await page.getByText('Your First is').first().waitFor({ timeout: BOOT_TIMEOUT_MS });
      if (process.env.PLAY_RUN_TRACES) await page.evaluate(() => window.__DEBUG.enableTracing());
    }
    await page.waitForFunction(() => typeof window.__DEBUG?.tick === 'function', null, { timeout: BOOT_TIMEOUT_MS });
    await play(page);
    if (TRACE_CATEGORIES.length > 0) writeFileSync(path.join(OUT_DIR, 'traces.json'), JSON.stringify([...collectedTraces.values()], null, 1));
  } catch (error) {
    record('error', { date: '', text: error instanceof Error ? error.message : String(error) });
  } finally {
    writeTranscript();
    if (browser) await browser.close();
    server.kill();
  }

  const report = checkTranscript(events);
  console.log(report.summary.join('\n'));
  for (const problem of report.problems) console.error(`FAIL  ${problem}`);
  console.log(`\nTranscript: ${path.join(OUT_DIR, 'transcript.md')}`);
  process.exit(report.problems.length > 0 ? 1 : 0);
}

main();
