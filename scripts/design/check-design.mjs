// `npm run check:design`: the design reference must stay short and must not name things that are gone.
//
// The game had a design reference three times before (the word list, the canon pages, the vision
// notebook; all on the archive branch). Each grew past what anyone loads and drifted from the code,
// so threads stopped reading it. This check is what keeps the fourth one in use: a page is small,
// covers real code, and every file, constant, command and scorecard row it names exists.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { AGENT_FILE, DESIGN_DIR, INDEX_FILE, globToRegExp, readPages } from './read-design.mjs';
import { readEvalIds } from '../steering/read-steering.mjs';

/** A page is read whole by an agent before it builds. Past this it is skimmed, then skipped. */
const PAGE_MAX_BYTES = 6_500;
/** The index is loaded by every thread that touches the game's rules. */
const INDEX_MAX_BYTES = 5_000;
/** One page per system of the game, not per feature. */
const PAGES_MAX = 12;

const REPO_PATH = /`((?:Docs|src|scripts|public|\.claude|\.github)(?:\/[A-Za-z0-9_.-]+)+\.(?:md|ts|tsx|html|json|mjs|js|yml)|[A-Z]+\.md)`/g;
const CONSTANT = /`([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)`/g;
const COMMAND = /`npm run ([a-z0-9:-]+)/g;
const ROW = /`([a-z][a-z0-9]*(?:-[a-z0-9]+)+)`/g;

const problems = [];
const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n').filter(Boolean);
const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts ?? {};
const evalIds = new Set(readEvalIds());
const pages = readPages();
const index = { file: path.join(DESIGN_DIR, INDEX_FILE), name: INDEX_FILE, text: existsSync(path.join(DESIGN_DIR, INDEX_FILE)) ? readFileSync(path.join(DESIGN_DIR, INDEX_FILE), 'utf8') : '' };
const agent = { file: AGENT_FILE, name: AGENT_FILE, text: existsSync(AGENT_FILE) ? readFileSync(AGENT_FILE, 'utf8') : '' };

if (!index.text) problems.push(`${index.file} is missing.`);
if (!agent.text) problems.push(`${AGENT_FILE} is missing: the pages have no reader.`);
if (pages.length > PAGES_MAX) problems.push(`${DESIGN_DIR}: ${pages.length} pages; the limit is ${PAGES_MAX}. A page is a system of the game, not a feature. Merge two.`);
if (Buffer.byteLength(index.text) > INDEX_MAX_BYTES) problems.push(`${index.file}: ${Buffer.byteLength(index.text)} bytes; the limit is ${INDEX_MAX_BYTES}.`);

const constantSeen = new Map();
function constantExists(name) {
  if (!constantSeen.has(name)) {
    let found = true;
    try { execFileSync('git', ['grep', '-q', '-w', '-F', name, '--', 'src', 'scripts', ':!scripts/design'], { stdio: 'ignore' }); } catch { found = false; }
    constantSeen.set(name, found);
  }
  return constantSeen.get(name);
}

function checkPointers(doc) {
  for (const [, ref] of doc.text.matchAll(REPO_PATH)) if (!existsSync(ref)) problems.push(`${doc.file}: names \`${ref}\`, which does not exist.`);
  for (const [, name] of doc.text.matchAll(CONSTANT)) if (!constantExists(name)) problems.push(`${doc.file}: names the constant \`${name}\`, which is nowhere in src/ or scripts/.`);
  for (const [, cmd] of doc.text.matchAll(COMMAND)) if (!scripts[cmd]) problems.push(`${doc.file}: names \`npm run ${cmd}\`, which package.json does not define.`);
  for (const line of doc.text.split('\n')) {
    if (!/\*\*Scorecard/.test(line)) continue;
    for (const [, id] of line.matchAll(ROW)) if (!evalIds.has(id)) problems.push(`${doc.file}: names scorecard row \`${id}\`, which public/dashboards/evals.js does not define.`);
  }
}

checkPointers(index);
checkPointers(agent);
for (const page of pages) {
  const bytes = Buffer.byteLength(page.text);
  if (bytes > PAGE_MAX_BYTES) problems.push(`${page.file}: ${bytes} bytes; the limit is ${PAGE_MAX_BYTES}. Cut what the code already says, or what is no longer open.`);
  if (!page.hasFront || !page.front.system || !page.front.read_when) problems.push(`${page.file}: needs frontmatter with "system" and "read_when".`);
  if (!Array.isArray(page.front.code)) page.front.code = [];
  for (const glob of page.front.code) {
    const re = globToRegExp(glob);
    if (!tracked.some(f => re.test(f))) problems.push(`${page.file}: its "code" entry ${glob} matches no file.`);
  }
  if (page.front.kind !== 'principles') for (const heading of ['## What it is for', '## How it connects', '## Decided', '## Levers', '## How it is measured', '## Open']) {
    if (!page.text.includes(`\n${heading}\n`)) problems.push(`${page.file}: has no "${heading}" section.`);
  }
  if (!index.text.includes(`(${page.name})`)) problems.push(`${index.file}: does not list ${page.name}.`);
  checkPointers(page);
}

if (problems.length) { console.error(`check:design failed:\n${problems.map(p => `  - ${p}`).join('\n')}`); process.exit(1); }
const total = pages.reduce((n, p) => n + Buffer.byteLength(p.text), 0);
console.log(`check:design: ${pages.length} pages, ${Math.round(total / 1000)} KB in all, ${constantSeen.size} constants and every named file, command and scorecard row found.`);
