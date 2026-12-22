// Shared by the design tools: where the design reference lives and how a page says which code it covers.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

export const DESIGN_DIR = 'Docs/design';
export const INDEX_FILE = 'README.md';
export const AGENT_FILE = '.claude/agents/game-designer.md';

/** The frontmatter of a page: `system`, `read_when` and the `code` globs it covers. */
export function readPage(file) {
  const text = readFileSync(file, 'utf8');
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  const front = { system: '', read_when: '', code: [] };
  if (m) {
    let list = null;
    for (const line of m[1].split('\n')) {
      const item = line.match(/^\s+-\s+(.+)$/);
      if (item && list) { front[list].push(item[1].trim()); continue; }
      const kv = line.match(/^([a-z_]+):\s*(.*)$/);
      if (!kv) continue;
      if (kv[2] === '') { list = kv[1]; front[list] = []; } else { list = null; front[kv[1]] = kv[2].trim(); }
    }
  }
  return { file, name: path.basename(file), text, front, hasFront: Boolean(m) };
}

/** Every system page (the index is not one). */
export function readPages() {
  return readdirSync(DESIGN_DIR).filter(f => f.endsWith('.md') && f !== INDEX_FILE).sort().map(f => readPage(path.join(DESIGN_DIR, f)));
}

/** `src/engine/essence*.ts` and `src/data/encounters/**` as a test on a repo path. */
export function globToRegExp(glob) {
  const body = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*');
  return new RegExp(`^${body}$`);
}
