// A quick look at one screen, for the director's inner loop.
//   node scripts/look.mjs scene      the first scene with a hand, top and scrolled to the bottom
//   LOOK_QUERY='spawn=reputation.star.the_star_pilgrim&outcome=failure' node scripts/look.mjs aftermath
//                                    a lost ending: extra URL flags ride on LOOK_QUERY
//   node scripts/look.mjs swing      plays every card it can and stops where a step opens on
//                                    "Your cards turned this" (a matter of luck: it may never come)
// LOOK_CARDS=1 plays what it can on the way to an ending, so the god's hand is in the story.
// LOOK_HOVER=<selector> adds a picture with that element's hover open.
// Needs a dev server: `npx vite --port 5199 --strictPort`. Pictures go to .cache/look/.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const BASE = process.env.LOOK_BASE ?? 'http://127.0.0.1:5199';
const OUT = '.cache/look';
const MAX_STEPS = 60;
const TICKS_PER_STEP = 6;
const SETTLE_MS = 1200;
const want = process.argv[2] ?? 'scene';
const width = Number(process.env.LOOK_W ?? 1920);
const height = Number(process.env.LOOK_H ?? 1080);

const TARGETS = {
  scene: '[data-testid="nudge-commit"]',
  aftermath: '[data-testid="aftermath-pinned-exit"]',
  swing: '[data-testid="veil-last-step-swing"]',
};
/** Card buttons in the hand, without their inner parts. */
const CARD_PARTS = /nudge-card-(art|keyword|cost|provenance|odds|channel|row|lean|title|name|desc)/;
const playHand = () => page.evaluate((parts) => {
  const cards = [...document.querySelectorAll('[data-testid^="nudge-card-"]')]
    .filter((n) => n.offsetParent && !new RegExp(parts).test(n.getAttribute('data-testid')));
  for (const card of cards) card.click();
  return cards.length;
}, CARD_PARTS.source);

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
const extra = process.env.LOOK_QUERY ? `&${process.env.LOOK_QUERY}` : '';
await page.goto(`${BASE}/?view=game&seeded&size=medium${extra}`, { waitUntil: 'domcontentloaded', timeout: 120_000 });
await page.waitForFunction(() => window.__DEBUG?.tick, null, { timeout: 120_000 });
// LOOK_EVAL runs once in the page before the walk, e.g. to pin a story's outcome.
if (process.env.LOOK_EVAL) await page.evaluate(process.env.LOOK_EVAL).catch((e) => console.log(`look: LOOK_EVAL failed: ${e.message}`));
const has = (sel) => page.locator(sel).first().isVisible().catch(() => false);
let found = false;
let stops = 0;
for (let i = 0; i < MAX_STEPS && !found; i += 1) {
  if (await has(TARGETS[want])) { found = true; break; }
  if (want === 'swing' && (await has(TARGETS.scene))) {
    await playHand();
    await page.waitForTimeout(300);
  }
  if (want === 'swing' && (await has(TARGETS.aftermath))) {
    await page.locator(TARGETS.aftermath).click().catch(() => {});
    await page.waitForTimeout(600);
    continue;
  }
  if ((want === 'aftermath' || want === 'swing') && (await has(TARGETS.scene))) {
    stops += 1;
    if (process.env.LOOK_CARDS) { await playHand(); await page.waitForTimeout(300); }
    // A covering layer (a first-use hint, a gift) can sit over the button: press it anyway.
    await page.locator(TARGETS.scene).first().click({ timeout: 5000 })
      .catch(() => page.locator(TARGETS.scene).first().evaluate((el) => el.click()));
    await page.waitForTimeout(2500);
    continue;
  }
  const pass = page.locator('[data-testid="veil-let-world-turn"], button:has-text("Let the world turn")').first();
  if (await pass.isVisible().catch(() => false)) await pass.click().catch(() => {});
  await page.evaluate(async (n) => { await window.__DEBUG.dismissBeats?.(); await window.__DEBUG.tick(n); }, TICKS_PER_STEP).catch(() => {});
  await page.waitForTimeout(400);
}
if (!found) { console.log(`look: never reached "${want}"`); await browser.close(); process.exit(1); }
await page.waitForTimeout(SETTLE_MS);
const tag = `${want}-${width}`;
await page.screenshot({ path: `${OUT}/${tag}-top.png`, animations: 'disabled' });
if (process.env.LOOK_HOVER) {
  // LOOK_HOVER='[data-testid="nudge-forecast-pill"]' also saves the screen with that mark's hover open.
  await page.locator(process.env.LOOK_HOVER).first().hover().catch(() => {});
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${tag}-hover.png`, animations: 'disabled' });
}
if (process.env.LOOK_CLICK) {
  // LOOK_CLICK='[data-testid="card-offer-..."]' presses that control and saves the screen after it.
  await page.locator(process.env.LOOK_CLICK).first().click({ timeout: 5000 }).catch((e) => console.log(`look: LOOK_CLICK failed: ${e.message.split('\n')[0]}`));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${tag}-clicked.png`, animations: 'disabled' });
  const deck = await page.evaluate(async () => (await window.__DEBUG.getRepertoire?.())?.entries?.length).catch(() => undefined);
  console.log(`look: deck holds ${deck} cards after the click`);
}
await page.evaluate(() => { const c = document.querySelector('[data-testid="veil-content-column"], [data-testid="aftermath-content-column"]'); if (c) c.scrollTop = c.scrollHeight; });
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/${tag}-bottom.png`, animations: 'disabled' });
console.log(`look: ${OUT}/${tag}-top.png and -bottom.png${want === 'aftermath' ? ` (the scene stopped for the player ${stops} time${stops === 1 ? '' : 's'})` : ''}`);
await browser.close();
