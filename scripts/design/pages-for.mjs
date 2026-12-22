// `npm run design:for [-- <file> ...]`: which design pages cover a change.
// With no files it reads the change itself: everything that differs from main, committed or not.
import { execFileSync } from 'node:child_process';
import { DESIGN_DIR, INDEX_FILE, globToRegExp, readPages } from './read-design.mjs';

const git = (...args) => { try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

let files = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!files.length) {
  const base = git('merge-base', 'HEAD', 'origin/main') || git('merge-base', 'HEAD', 'main');
  const changed = base ? git('diff', '--name-only', base) : '';
  const untracked = git('ls-files', '--others', '--exclude-standard');
  files = [...new Set(`${changed}\n${untracked}`.split('\n').filter(Boolean))];
}

const hits = [];
for (const page of readPages()) {
  const tests = (page.front.code ?? []).map(globToRegExp);
  const matched = files.filter(f => !/(__tests__|\.test\.)/.test(f) && tests.some(re => re.test(f)));
  if (matched.length) hits.push({ page, matched });
}
hits.sort((a, b) => b.matched.length - a.matched.length);

console.log(`Always: ${DESIGN_DIR}/${INDEX_FILE} and ${DESIGN_DIR}/principles.md`);
if (!files.length) console.log('No changed files found. Name files after --, or read the index and pick by system.');
else if (!hits.length) console.log(`None of the ${files.length} changed files belongs to a system page. If the change alters a rule of the game, pick the page by system from the index.`);
for (const { page, matched } of hits) {
  console.log(`\n${page.file}  (${page.front.system})`);
  for (const f of matched.slice(0, 6)) console.log(`    ${f}`);
  if (matched.length > 6) console.log(`    and ${matched.length - 6} more`);
}

const covered = new Set(hits.flatMap(h => h.matched));
const loose = files.filter(f => !covered.has(f) && /^(src\/(engine|data|types)|scripts)\//.test(f) && !/(__tests__|\.test\.)/.test(f));
if (hits.length && loose.length) {
  console.log(`\nNo page covers these ${loose.length} changed files. Pick their system from the index, and add them to that page's "code" list:`);
  for (const f of loose.slice(0, 12)) console.log(`    ${f}`);
  if (loose.length > 12) console.log(`    and ${loose.length - 12} more`);
}
