// Plays the game in a real browser and fails on any error.
//
// Run before a build goes to Christian: `npm run play:smoke`.
// It starts the dev server, opens the front door and a seeded game, runs the
// world forward, and exits non-zero if the page threw, the console logged a
// game error, the debug bridge is missing, or the clock did not move.
// Screenshots land in `.cache/play-smoke/`.
//
// Needs Playwright and a Chromium it can launch (`npx playwright install chromium`
// on a machine that has none).

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const PORT = Number(process.env.PLAY_SMOKE_PORT ?? 5199);
const TICKS = Number(process.env.PLAY_SMOKE_TICKS ?? 300);
/** `__DEBUG.tick` clamps one call to this many ticks. */
const TICKS_PER_CALL = 100;
const BOOT_TIMEOUT_MS = 120_000;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('.cache/play-smoke');

/** Console errors that are not the game's fault (blocked third-party requests). */
const IGNORED_CONSOLE = [/Failed to load resource/i, /net::ERR_/i, /sentry/i];

const failures = [];
const fail = (message) => {
  failures.push(message);
  console.error(`FAIL  ${message}`);
};

async function waitForServer() {
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`dev server did not answer on ${BASE}`);
}

async function main() {
  let chromium;
  try {
    // require, not import: it also finds a globally installed Playwright.
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    console.error('play-smoke needs Playwright: npm install --no-save playwright');
    process.exit(2);
  }

  mkdirSync(OUT_DIR, { recursive: true });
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
    page.on('pageerror', (error) => fail(`page threw: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const text = message.text();
      if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) return;
      fail(`console error: ${text.slice(0, 300)}`);
    });

    // 1. The front door renders its way in.
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: BOOT_TIMEOUT_MS });
    await page.getByText('New World').first().waitFor({ timeout: BOOT_TIMEOUT_MS });
    await page.screenshot({ path: path.join(OUT_DIR, '01-front-door.png') });
    console.log('ok    front door');

    // 2. The seeded game boots with the debug bridge.
    await page.goto(`${BASE}/?view=game&seeded&size=medium`, {
      waitUntil: 'domcontentloaded',
      timeout: BOOT_TIMEOUT_MS,
    });
    await page.waitForFunction(() => typeof window.__DEBUG?.tick === 'function', null, {
      timeout: BOOT_TIMEOUT_MS,
    });
    await page.getByText('Your First is').first().waitFor({ timeout: BOOT_TIMEOUT_MS });
    await page.screenshot({ path: path.join(OUT_DIR, '02-game-start.png') });
    console.log('ok    seeded game');

    // 3. The world runs forward without throwing.
    const clockBefore = await page.evaluate(() => document.body.innerText.slice(0, 200));
    for (let done = 0; done < TICKS; done += TICKS_PER_CALL) {
      await page.evaluate(async (n) => {
        await window.__DEBUG.tick(n);
        if (typeof window.__DEBUG.dismissBeats === 'function') await window.__DEBUG.dismissBeats();
      }, Math.min(TICKS_PER_CALL, TICKS - done));
    }
    await page.waitForTimeout(1500);
    const clockAfter = await page.evaluate(() => document.body.innerText.slice(0, 200));
    await page.screenshot({ path: path.join(OUT_DIR, '03-after-ticks.png') });
    if (clockBefore === clockAfter) fail(`the screen did not change after ${TICKS} ticks`);
    else console.log(`ok    ${TICKS} ticks`);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  if (failures.length > 0) {
    console.error(`\nplay-smoke: ${failures.length} failure(s). Screenshots: ${OUT_DIR}`);
    process.exit(1);
  }
  console.log(`\nplay-smoke: passed. Screenshots: ${OUT_DIR}`);
}

main();
