// A held-open browser an agent player drives over HTTP, one page per player.
//   node scripts/agent-player/driver.mjs <port> <startUrl> <outDir>
// GET /shot              save a screenshot, returns its path
// GET /click?x=&y=       click at screenshot coordinates
// GET /hover?x=&y=       move the mouse there
// GET /key?k=Escape      press a key
// GET /type?t=hello     type text into the focused field
// GET /scroll?dy=&x=&y=  wheel at a point (where the mouse last was when x and y are left out)
// GET /wait?ms=          wait (max 8000)
// Every action answers with the path of a fresh screenshot taken after it.
import http from 'node:http';
import { appendFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const [port, startUrl, outDir] = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)('playwright');
const SETTLE_MS = 900;
const MAX_WAIT_MS = 8000;
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
// Errors go to a file as they happen: a round's crash (round 21, "Needs you") could not be traced
// because they lived only in this process.
const logError = (kind, text) => { errors.push(text); try { appendFileSync(`${outDir}/errors.log`, `[shot ${n}] ${kind}: ${text}\n`); } catch { /* the round goes on */ } };
page.on('pageerror', (e) => logError('pageerror', e.stack || e.message));
page.on('console', (m) => { if (m.type() === 'error') logError('console', m.text().slice(0, 2000)); });
await page.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: 120_000 });
let n = 0;
const shot = async () => {
  n += 1;
  const file = `${outDir}/${String(n).padStart(3, '0')}.png`;
  await page.screenshot({ path: file });
  return file;
};
// Where the mouse last was; the middle of the screen until a player moves it.
let last = { x: 960, y: 540 };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const q = (k) => Number(u.searchParams.get(k) ?? 0);
  try {
    if (u.pathname === '/click') { last = { x: q('x'), y: q('y') }; await page.mouse.click(last.x, last.y); }
    else if (u.pathname === '/hover') { last = { x: q('x'), y: q('y') }; await page.mouse.move(last.x, last.y); }
    else if (u.pathname === '/type') await page.keyboard.type(u.searchParams.get('t') ?? '');
    else if (u.pathname === '/key') await page.keyboard.press(u.searchParams.get('k') ?? 'Escape');
    else if (u.pathname === '/scroll') {
      // With no point given the wheel turns where the mouse last was. It used to move to
      // 0,0 first, so a bare /scroll?dy= scrolled nothing (round 23: "my scroll did nothing").
      if (u.searchParams.has('x') && u.searchParams.has('y')) last = { x: q('x'), y: q('y') };
      await page.mouse.move(last.x, last.y);
      await page.mouse.wheel(0, q('dy'));
    }
    else if (u.pathname === '/wait') await page.waitForTimeout(Math.min(q('ms'), MAX_WAIT_MS));
    else if (u.pathname === '/quit') { res.end('bye'); await browser.close(); process.exit(0); }
    await page.waitForTimeout(SETTLE_MS);
    res.end(`${await shot()}${errors.length ? `\npage errors: ${errors.splice(0).join(' | ')}` : ''}\n`);
  } catch (e) {
    res.end(`failed: ${e.message}\n`);
  }
}).listen(Number(port), '127.0.0.1', () => console.log(`driver on ${port}`));
