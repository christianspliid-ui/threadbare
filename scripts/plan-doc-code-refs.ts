/**
 * Plan-doc code-reference check (THR-2273, ontology loops 3/3).
 *
 * The cheap half of design-governance Step 0.6 ("does this substrate exist?"):
 * every backticked code reference in a plan doc must resolve in the tree or be
 * declared new by the plan. The judgment half — is the substrate *alive*, not
 * just present — stays with the author.
 *
 * Extraction is deliberately narrow (precision is the whole value; a noisy lint
 * gets ignored). A backticked span is a code reference only when it is exactly:
 *   - a repo path under `src/`, `scripts/` or `Docs/`,
 *   - a `PascalCase` name with at least two humps,
 *   - a `SCREAMING_SNAKE` constant,
 *   - a `snake_case` literal with at least one underscore, or
 *   - a `camelCase(` / `camelCase()` function call.
 * Bare `camelCase` without parentheses is NOT extracted: it collides with
 * ordinary property names and prose.
 *
 * Resolution is a token-set lookup over one index of `src/` and `scripts/`
 * (word-boundary equivalent). Tokenising the whole file also covers NodeType /
 * EdgeType members, EDGE_SCHEMA keys and the world-object / content-object
 * discriminators, with no union parsing (impediment row 509: never slice a union
 * to the first `;`).
 *
 * Declared-new escape: a `## New names` section (every backticked name in it),
 * a table column headed `New` / `New names`, or an inline `(new)` right after
 * the backticked name. A declared-new name that already resolves is a collision.
 */

import fs from 'node:fs';
import path from 'node:path';

export type CodeRefKind = 'path' | 'pascal' | 'constant' | 'snake' | 'call';

export type CodeRef = { text: string; kind: CodeRefKind; line: number };

export type CodeRefFinding = {
  check: 'code-ref-unresolved' | 'code-ref-collision';
  line: number;
  message: string;
};

export type CodeIndex = {
  tokens: Set<string>;
  /** Tokens grouped by length, for the near-miss search. */
  byLength: Map<number, string[]>;
};

// Tunable (NFP #1).
export const INDEX_ROOTS = ['src', 'scripts'] as const;
export const INDEX_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.json']);
export const NEAR_MISS_MAX_DISTANCE = 2;
export const NEAR_MISS_MIN_LENGTH = 6;
const PATH_PREFIXES = ['src/', 'scripts/', 'Docs/'] as const;
const NEW_NAMES_HEADING = /^##\s+New names\s*$/iu;
const TOKEN_PATTERN = /[A-Za-z_][A-Za-z0-9_]*/gu;

const PASCAL_PATTERN = /^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)+$/u;
const CONSTANT_PATTERN = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/u;
const SNAKE_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/u;
const CALL_PATTERN = /^([a-z][a-z0-9]*[A-Z][A-Za-z0-9]*)\(\)?$/u;
const SPAN_PATTERN = /`([^`\n]+)`/gu;

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.cache']);

function walk(dir: string, out: string[]): void {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return; // fail-soft: an unreadable directory just contributes nothing
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), out);
    } else if (INDEX_EXTENSIONS.has(path.extname(entry.name))) {
      out.push(path.join(dir, entry.name));
    }
  }
}

/** One pass over the tree; built once per run, never per identifier. */
export function buildCodeIndex(repoRoot: string): CodeIndex {
  const files: string[] = [];
  for (const root of INDEX_ROOTS) walk(path.join(repoRoot, root), files);
  const tokens = new Set<string>();
  for (const file of files) {
    let text: string;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const match of text.matchAll(TOKEN_PATTERN)) tokens.add(match[0]);
  }
  const byLength = new Map<number, string[]>();
  for (const token of tokens) {
    const bucket = byLength.get(token.length);
    if (bucket) bucket.push(token);
    else byLength.set(token.length, [token]);
  }
  return { tokens, byLength };
}

export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Closest indexed identifier within NEAR_MISS_MAX_DISTANCE, or null. Deterministic: ties break alphabetically. */
export function nearestIdentifier(name: string, index: CodeIndex): string | null {
  if (name.length < NEAR_MISS_MIN_LENGTH) return null;
  let best: string | null = null;
  let bestDistance = NEAR_MISS_MAX_DISTANCE + 1;
  for (let len = name.length - NEAR_MISS_MAX_DISTANCE; len <= name.length + NEAR_MISS_MAX_DISTANCE; len++) {
    for (const candidate of index.byLength.get(len) ?? []) {
      const distance = editDistance(name, candidate);
      if (distance < bestDistance || (distance === bestDistance && best !== null && candidate < best)) {
        best = candidate;
        bestDistance = distance;
      }
    }
  }
  return bestDistance <= NEAR_MISS_MAX_DISTANCE ? best : null;
}

function classifySpan(span: string): { text: string; kind: CodeRefKind } | null {
  const raw = span.trim();
  if (PATH_PREFIXES.some((prefix) => raw.startsWith(prefix))) {
    // Strip a `:line` / `:12-30` suffix and trailing punctuation; skip globs,
    // placeholders and anything with spaces (prose, not a path).
    const cleaned = raw.replace(/:\d+(?:-\d+)?$/u, '').replace(/[.,;)]+$/u, '');
    if (/[\s*<>{}[\]|]/u.test(cleaned) || cleaned.includes('…') || cleaned.includes('...')) return null;
    return { text: cleaned, kind: 'path' };
  }
  const call = CALL_PATTERN.exec(raw);
  if (call) return { text: call[1], kind: 'call' };
  if (CONSTANT_PATTERN.test(raw)) return { text: raw, kind: 'constant' };
  if (PASCAL_PATTERN.test(raw)) return { text: raw, kind: 'pascal' };
  if (SNAKE_PATTERN.test(raw)) return { text: raw, kind: 'snake' };
  return null;
}

/** Lines outside fenced code blocks, as [1-based line number, text]. */
function proseLines(lines: string[]): Array<[number, string]> {
  const out: Array<[number, string]> = [];
  let fence: string | null = null;
  lines.forEach((line, i) => {
    const marker = /^\s*(```+|~~~+)/u.exec(line);
    if (marker) {
      if (fence === null) fence = marker[1][0];
      else if (marker[1][0] === fence) fence = null;
      return;
    }
    if (fence === null) out.push([i + 1, line]);
  });
  return out;
}

function spansOf(line: string): Array<{ span: string; end: number }> {
  const out: Array<{ span: string; end: number }> = [];
  for (const m of line.matchAll(SPAN_PATTERN)) out.push({ span: m[1], end: (m.index ?? 0) + m[0].length });
  return out;
}

/** Names the plan declares as introduced by itself. */
export function collectDeclaredNew(lines: string[]): Set<string> {
  const declared = new Set<string>();
  const prose = proseLines(lines);
  let inNewNames = false;
  let newColumn = -1;
  for (const [, line] of prose) {
    if (/^##\s/u.test(line)) {
      inNewNames = NEW_NAMES_HEADING.test(line.trim());
      newColumn = -1;
      continue;
    }
    if (inNewNames) {
      for (const { span } of spansOf(line)) {
        const ref = classifySpan(span);
        if (ref) declared.add(ref.text);
      }
    }
    if (/^\s*\|/u.test(line)) {
      const cells = line.trim().replace(/^\||\|$/gu, '').split('|').map((c) => c.trim());
      const header = cells.findIndex((c) => /^new( names?)?$/iu.test(c.replace(/[*_]/gu, '')));
      if (header >= 0) {
        newColumn = header;
        continue;
      }
      if (newColumn >= 0 && cells[newColumn] !== undefined && !/^:?-+:?$/u.test(cells[newColumn])) {
        for (const { span } of spansOf(cells[newColumn])) {
          const ref = classifySpan(span);
          if (ref) declared.add(ref.text);
        }
      }
    } else {
      newColumn = -1;
    }
    for (const { span, end } of spansOf(line)) {
      if (/^\s*\(new\)/iu.test(line.slice(end))) {
        const ref = classifySpan(span);
        if (ref) declared.add(ref.text);
      }
    }
  }
  return declared;
}

/** Every code-looking backticked reference outside fenced blocks, with its line. */
export function extractCodeRefs(lines: string[]): CodeRef[] {
  const refs: CodeRef[] = [];
  for (const [lineNo, line] of proseLines(lines)) {
    for (const { span } of spansOf(line)) {
      const ref = classifySpan(span);
      if (ref) refs.push({ ...ref, line: lineNo });
    }
  }
  return refs;
}

function resolves(ref: CodeRef, index: CodeIndex, repoRoot: string): boolean {
  if (ref.kind === 'path') {
    const trimmed = ref.text.replace(/\/+$/u, '');
    return fs.existsSync(path.join(repoRoot, trimmed));
  }
  return index.tokens.has(ref.text);
}

/**
 * Check one plan doc. `getIndex` is lazy so a run over docs with no code
 * references never walks the tree.
 */
export function checkCodeRefs(lines: string[], repoRoot: string, getIndex: () => CodeIndex): CodeRefFinding[] {
  const refs = extractCodeRefs(lines);
  const declared = collectDeclaredNew(lines);
  if (refs.length === 0 && declared.size === 0) return [];
  const index = getIndex();
  const findings: CodeRefFinding[] = [];
  const seen = new Set<string>();
  const declaredReported = new Set<string>();
  for (const ref of refs) {
    const key = `${ref.kind}:${ref.text}`;
    if (declared.has(ref.text)) {
      if (!declaredReported.has(ref.text) && resolves(ref, index, repoRoot)) {
        declaredReported.add(ref.text);
        findings.push({
          check: 'code-ref-collision',
          line: ref.line,
          message: `\`${ref.text}\` is declared new by this plan but already exists in the tree — extend it or pick another name.`,
        });
      }
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    if (resolves(ref, index, repoRoot)) continue;
    const near = ref.kind === 'path' ? null : nearestIdentifier(ref.text, index);
    findings.push({
      check: 'code-ref-unresolved',
      line: ref.line,
      message:
        `\`${ref.text}\` resolves nowhere in ${ref.kind === 'path' ? 'the repo' : 'src/ or scripts/'} and is not declared new` +
        `${near ? ` — nearest existing: \`${near}\`` : ''}. List it under \`## New names\` or mark it \`(new)\`.`,
    });
  }
  return findings;
}
