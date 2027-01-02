// Re-takes the pictures on the symbol page (public/symbols/img/) from the running game.
//   npx vite --port 5199 --strictPort      (in another terminal)
//   npm run symbols:capture                about six minutes
// The crops are fixed boxes on the seeded medium world at 1920x1080, the world every
// picture on the page was taken in. If the layout moves, a crop shows the wrong thing:
// open public/symbols/index.html, look, and fix the box here. Pictograms are not
// pictures: `npm run symbols:icons` writes those from the registry.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.SYMBOLS_BASE ?? 'http://127.0.0.1:5199';
const OUT = 'public/symbols/img';
const SEEDED = `${BASE}/?view=game&seeded&size=medium`;
const MAP_TICKS = 200;
const SCENE_SEARCH_STEPS = 60;
const TICKS_PER_STEP = 6;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const open = async (url) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(90_000);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForFunction(() => window.__DEBUG?.tick, null, { timeout: 120_000 });
  return page;
};
const clip = (page, name, [x0, y0, x1, y1]) =>
  page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const SCENE = '[data-testid="nudge-commit"]';
const ENDING = '[data-testid="aftermath-pinned-exit"]';

async function untilVisible(page, sel, { pressScene = false } = {}) {
  for (let i = 0; i < SCENE_SEARCH_STEPS; i += 1) {
    if (await visible(page, sel)) return true;
    if (pressScene && (await visible(page, SCENE))) {
      await page.locator(SCENE).first().evaluate((el) => el.click());
      await page.waitForTimeout(2500);
      continue;
    }
    const turn = page.locator('[data-testid="veil-let-world-turn"], button:has-text("Let the world turn")').first();
    if (await turn.isVisible().catch(() => false)) await turn.click().catch(() => {});
    await page.evaluate(async (n) => { await window.__DEBUG.dismissBeats?.(); await window.__DEBUG.tick(n); }, TICKS_PER_STEP).catch(() => {});
    await page.waitForTimeout(400);
  }
  return false;
}

// 1. The first scene with a hand, its step two, and the rails beside it.
{
  const page = await open(SEEDED);
  if (!(await untilVisible(page, SCENE))) throw new Error('symbols: no scene with a hand came');
  await page.waitForTimeout(1200);
  for (const [name, box] of Object.entries({
    'scene-header': [700, 95, 1600, 225], 'scene-legend': [700, 275, 1600, 330], 'at-stake': [370, 340, 630, 445],
    'rail-essence': [0, 270, 310, 475], 'rail-rows': [0, 935, 310, 1065], 'rail-cards': [0, 650, 310, 730],
    'dot-steps': [704, 96, 826, 124], 'dot-refill': [14, 280, 160, 318], 'dot-help': [700, 336, 995, 362],
  })) await clip(page, name, box);
  await page.evaluate(() => { const c = document.querySelector('[data-testid="veil-content-column"]'); if (c) c.scrollTop = c.scrollHeight; });
  await page.waitForTimeout(400);
  for (const [name, box] of Object.entries({ cards: [705, 605, 1585, 872], 'hand-foot': [700, 928, 1600, 1010], 'dot-odds': [712, 832, 905, 860] })) await clip(page, name, box);
  await page.locator('button:has-text("Play no card")').first().click().catch(() => {});
  await page.waitForTimeout(2500);
  await clip(page, 'step2-header', [700, 95, 1600, 230]);
  await page.close();
}

// 2. One won and one lost ending of the same scene.
for (const [outcome, prefix] of [['success', 'win'], ['failure', 'loss']]) {
  const page = await open(`${SEEDED}&spawn=reputation.star.the_star_pilgrim&outcome=${outcome}`);
  if (!(await untilVisible(page, ENDING, { pressScene: true }))) throw new Error(`symbols: no ${prefix} ending came`);
  await page.waitForTimeout(1200);
  await clip(page, `${prefix}-dots`, [700, 95, 1000, 130]);
  await clip(page, `${prefix}-chip`, prefix === 'win' ? [700, 700, 1600, 765] : [700, 670, 1600, 765]);
  await page.close();
}

// 3. The map after a season or two, staying silent in every scene, and its windows.
{
  const page = await open(SEEDED);
  const clear = async () => {
    for (let i = 0; i < 4; i += 1) {
      const silent = page.locator('button:has-text("Play no card")').first();
      if (await silent.isVisible().catch(() => false)) { await silent.click().catch(() => {}); await page.waitForTimeout(1500); }
      if (await visible(page, ENDING)) { await page.locator(ENDING).first().click().catch(() => {}); await page.waitForTimeout(600); }
      const back = page.locator('text=Back to the map').first();
      if (await back.isVisible().catch(() => false)) { await back.click().catch(() => {}); await page.waitForTimeout(600); }
      await page.evaluate(async () => { await window.__DEBUG.dismissBeats?.(); }).catch(() => {});
    }
  };
  for (let t = 0; t < MAP_TICKS; t += TICKS_PER_STEP) {
    await clear();
    await page.evaluate(async (n) => { await window.__DEBUG.tick(n); }, TICKS_PER_STEP).catch(() => {});
    await page.waitForTimeout(200);
  }
  await clear();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
  for (const [name, box] of Object.entries({
    'rail-quint': [95, 65, 310, 180], topbar: [1060, 0, 1920, 48], 'lens-tabs': [335, 62, 755, 106],
    crossroads: [340, 725, 820, 1060], 'threads-card': [1605, 255, 1895, 480],
    'num-roads': [350, 855, 520, 890], 'num-lens': [340, 68, 560, 100], 'num-badge': [1415, 2, 1500, 42],
  })) await clip(page, name, box);
  const windows = [
    ['text=Rivals >> nth=0', { rivals: [1185, 55, 1490, 810], 'dot-rival': [1258, 196, 1390, 250] }],
    ['text=Doom >> nth=0', { 'doom-stages': [770, 240, 1420, 810], 'num-doom': [776, 290, 905, 325] }],
    ['text=Reaches >> nth=0', { 'god-reaches': [0, 835, 310, 1010], 'dot-reach': [10, 910, 250, 940] }],
    ['text=Kael Thornweaver >> nth=0', { 'sheet-head': [1320, 110, 1860, 275], 'sheet-tabs': [1320, 515, 1860, 600] }],
  ];
  for (const [sel, boxes] of windows) {
    await clear();
    await page.locator(sel).first().click({ timeout: 4000 }).catch(() => console.warn(`symbols: could not open ${sel}`));
    await page.waitForTimeout(1500);
    for (const [name, box] of Object.entries(boxes)) await clip(page, name, box);
    for (let k = 0; k < 3; k += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  }
  await page.close();
}

// 4. Whole families from the style guide.
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto(`${BASE}/?view=styleguide`, { waitUntil: 'networkidle', timeout: 120_000 });
  await page.waitForTimeout(3000);
  for (const id of ['odds-pips', 'rarity', 'spheres', 'stepdots', 'card-keyword-chip', 'reachstanding', 'activityicon']) {
    await page.locator(`#section-${id}`).screenshot({ path: `${OUT}/sg-${id}.png` });
  }
  await page.close();
}

await browser.close();
console.log(`symbols: pictures written to ${OUT}`);
