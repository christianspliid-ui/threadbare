#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { buildCodeIndex, checkCodeRefs, type CodeIndex } from './plan-doc-code-refs.ts';
import { SUBSYSTEMS } from './subsystems-registry.ts';

type Severity = 'error' | 'warn';

type Finding = {
  check: string;
  severity: Severity;
  message: string;
  file: string;
  line?: number;
  /** Fails the run with or without `--strict` (THR-1948: the plan-size cap). */
  blocking?: boolean;
};

type CandidateMode = 'paths' | 'staged' | 'all';

type SectionRange = {
  heading: string;
  startLine: number;
  endLine: number;
  body: string[];
};

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLANS_ROOT = path.join(repoRoot, 'Docs', 'plans');
const TEMPLATE_PATH = path.join(PLANS_ROOT, '_template.md');
const PLAN_DOC_PREFIX = 'Docs/plans/';
const PLAN_DOC_GLOB = 'Docs/plans/*.md';
const REQUIRED_NFP_COUNT = 7;
const REQUIRED_COORDINATION_KEYS = [
  'Suggested model',
  'Parallel-safe with',
  'Mutex with',
  'Files to touch',
] as const;
const HIGH_IMPACT_FILES = [
  'src/engine/graph.ts',
  'src/types/index.ts',
  'src/types/gameState.ts',
  'src/types/traits.ts',
  'src/engine/traceBuffer.ts',
] as const;
/**
 * Subsystem aliases too generic to be evidence that a plan *touches* that
 * subsystem (THR-717). These are ordinary English words that appear incidentally
 * in almost any design doc — matching on them flagged 15 of 25 subsystems on a
 * single plan, and a lint that fires on everything is one the repo learns to
 * ignore (the decay THR-686 named). Distinctive aliases (`quintessence`,
 * `apotheosis`, `schism`, `attachment`) still match.
 *
 * Tunable (NFP #1): removing an entry makes the lint stricter, adding one makes
 * it quieter. Neither can produce a false *negative* that matters — Step 0.7 is
 * a checklist item the designer owns; this lint is the nag, not the gate.
 */
const GENERIC_SUBSYSTEM_ALIASES = new Set<string>([
  'beat', 'clock', 'condition', 'control', 'effect', 'facet', 'faith', 'feed', 'goal', 'gold',
  'hidden', 'influence', 'interaction', 'item', 'items', 'knowledge', 'mark', 'market', 'milestone',
  'npc', 'objective', 'order', 'personality', 'pressure', 'project', 'quest', 'rank', 'resource',
  'resources', 'secret', 'secrets', 'signature', 'slot', 'standing', 'status', 'story', 'trait',
  'traits', 'travel', 'war', 'conflict', 'birth', 'death', 'clue', 'favor', 'attention', 'movement',
  'narrative', 'culture', 'economy', 'trade', 'reaction', 'initiative',
]);

const STRICT_FLAG = '--strict';
const HEADING_PATTERN = /^## /u;
const TABLE_ROW_PATTERN = /^\|.*\|$/u;
const CHECKBOX_PATTERN = /^- \[[ xX]\] /u;
const N_A_PATTERN = /^([A-Za-z ]+: )?N\/A — .+/u;
const FRONTMATTER_RULES = [
  /^> \*\*title:\*\* .+/mu,
  /^> \*\*linear_issue:\*\* THR-\d+/mu,
  /^> \*\*author:\*\* .+/mu,
  /^> \*\*created:\*\* \d{4}-\d{2}-\d{2}/mu,
  /^> \*\*three_pillars:\*\* .+/mu,
] as const;
const HARD_CODED_REQUIRED_HEADINGS = [
  '## Why this is load-bearing',
  '## Engine pillar',
  '## Content pillar',
  '## UI pillar',
  '## Wiring',
  '## Constants table',
  '## Tracing',
  '## Fail-soft table',
  '## Three-pillar check',
  '## Vision audit',
  '## Rulebook impact',
  '## NFP-compliance table',
  '## Done when',
  '## Coordination block',
  '## Notes for the executor',
] as const;
const PLAN_DOC_SKIP_PATTERNS = [
  /\/_template\.md$/u,
  /\/INDEX\.md$/u, // generated catalog (rebuild-plans-index), not a plan doc
  /\/wiring-checklist\.md$/u,
  /\/README\.md$/u,
  /-brainstorm\.md$/u,
  /-grill-me\.md$/u,
  /\/\.intent-proposals\//u, // intent-judge action proposals, a different document type (THR-692)
  // THR-1221 — Encounter Factory packets. Same reasoning as `.intent-proposals/`
  // above: everything in this directory is a stage artifact of the encounter line
  // (brief, draft, editorial, revised, systems, final, package, parked, batch
  // report), not a three-pillar plan doc, and none of them will ever grow an
  // `## Engine pillar` or a `## Coordination block`. Scoped to the directory rather
  // than to a filename suffix because the stage names are the skill's to change.
  //
  // Left un-skipped, each packet emits ~15 deterministic false findings, and a
  // single six-encounter batch writes around thirty packets — enough noise to bury
  // a real finding in the advisory output, which is the only way this lint pays for
  // itself while it stabilises.
  /\/plans\/encounters\//u,
] as const;
// Opt-out marker for standing reference docs that live in Docs/plans/ but are not
// dated plan docs and never will be (THR-686). A filename/date-prefix rule cannot
// express this: the canonical offender, `2026-04-16-systemic-wiring-guide.md`, is
// itself date-prefixed, so scoping to `20??-??-??-*.md` would still lint it and
// still emit its 31 deterministic false findings. The doc declares its own kind.
const PLAN_DOC_EXEMPT_PATTERN = /^>\s*\*\*lint_plan_doc:\*\*\s*exempt\b/mu;
// Only the head of the file is scanned for the marker, so a mention of the opt-out
// in prose further down (e.g. this rule being documented) cannot silently exempt.
const PLAN_DOC_EXEMPT_SCAN_LINES = 15;
// THR-1948 — plan-doc size cap. A plan for one ticket or slice states the goal, the
// three pillars, the files touched and the Done-when; it does not restate canon or
// survey options after the decision. Above WARN a finding nags; above FAIL the run
// exits 1 (pre-commit hook and `npm run gate` both block) unless the doc carries a
// `Plan-size-exempt: <reason>` line — multi-slice programme docs, audits.
// Tunable (NFP #1).
const PLAN_SIZE_WARN_LINES = 250;
const PLAN_SIZE_FAIL_LINES = 400;
// Docs whose filename date is before this only warn above the fail line, so an edit
// to an existing long doc (a handoff note on a 1,800-line programme plan) is not
// blocked. The lint already runs on changed docs only; this keeps that grandfather
// true when an old doc is touched again.
const PLAN_SIZE_ENFORCED_FROM = '2026-10-25';
const PLAN_SIZE_EXEMPT_PATTERN = /^[>\s*-]*\**Plan-size-exempt:\**\s*\S/mu;
const PLAN_SIZE_EXEMPT_SCAN_LINES = 30;
// The cap binds only dated plan docs directly under Docs/plans/. Pipeline packets in
// subdirectories (attachments/, encounters/) and undated reference docs are a
// different document type and are never size-capped.
const PLAN_DOC_DATE_PATTERN = /^Docs\/plans\/(\d{4}-\d{2}-\d{2})-[^/]*\.md$/u;

function normalizeRepoPath(value: string): string {
  return value.trim().replaceAll('\\', '/');
}

function toAbsolutePath(inputPath: string): string {
  return path.isAbsolute(inputPath) ? inputPath : path.join(repoRoot, inputPath);
}

function runGit(args: string[]): string {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function safeRunGit(args: string[]): string {
  try {
    return runGit(args);
  } catch {
    return '';
  }
}

function parsePorcelainLine(rawLine: string): string[] {
  if (!rawLine || rawLine.length < 4) return [];
  const payload = rawLine.slice(3).trim();
  if (!payload) return [];
  if (payload.includes(' -> ')) {
    const parts = payload.split(' -> ');
    return [normalizeRepoPath(parts[parts.length - 1] ?? '')].filter(Boolean);
  }
  return [normalizeRepoPath(payload)];
}

function parseNewlinePaths(raw: string): string[] {
  return raw
    .split(/\r?\n/u)
    .map((line) => normalizeRepoPath(line))
    .filter((line) => line.length > 0);
}

/**
 * Where `--staged` mode found its candidates. The first non-empty source wins, so
 * when anything at all is staged, unstaged edits are not considered — the skip
 * reason names the source so an empty set never reads as "nothing changed"
 * (THR-984 review).
 */
type GitCandidateSource = 'staged files' | 'working-tree changes' | 'the last commit';

function collectCandidateFilesFromGit(): { files: string[]; source: GitCandidateSource } {
  const staged = parseNewlinePaths(safeRunGit(['diff', '--name-only', '--cached', '--diff-filter=ACMR']));
  if (staged.length > 0) {
    return { files: staged, source: 'staged files' };
  }

  const porcelain = safeRunGit(['status', '--porcelain']);
  const statusPaths = porcelain
    .split(/\r?\n/u)
    .flatMap((line) => parsePorcelainLine(line))
    .filter((line) => line.length > 0);
  if (statusPaths.length > 0) {
    return { files: statusPaths, source: 'working-tree changes' };
  }

  const lastCommitPaths = parseNewlinePaths(
    safeRunGit(['diff-tree', '--no-commit-id', '--name-only', '-r', '--diff-filter=ACMR', 'HEAD']),
  );
  if (lastCommitPaths.length > 0) {
    return { files: lastCommitPaths, source: 'the last commit' };
  }

  return {
    files: parseNewlinePaths(safeRunGit(['show', '--pretty=', '--name-only', '--diff-filter=ACMR', 'HEAD'])),
    source: 'the last commit',
  };
}

function collectAllPlanFiles(): string[] {
  if (!fs.existsSync(PLANS_ROOT)) {
    return [];
  }

  return fs
    .readdirSync(PLANS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => normalizeRepoPath(path.join('Docs', 'plans', entry.name)));
}

function shouldSkipPlanDoc(repoPath: string): boolean {
  return PLAN_DOC_SKIP_PATTERNS.some((pattern) => pattern.test(`/${repoPath}`));
}

/**
 * True when the doc declares itself exempt via a `> **lint_plan_doc:** exempt` line
 * in its first PLAN_DOC_EXEMPT_SCAN_LINES lines. Fail-soft (NFP #4): an unreadable
 * file is reported as not-exempt so it still gets linted rather than silently passing.
 */
function isPlanDocExempt(repoPath: string): boolean {
  try {
    const head = fs
      .readFileSync(toAbsolutePath(repoPath), 'utf8')
      .split(/\r?\n/u)
      .slice(0, PLAN_DOC_EXEMPT_SCAN_LINES)
      .join('\n');
    return PLAN_DOC_EXEMPT_PATTERN.test(head);
  } catch {
    return false;
  }
}

function addFinding(findings: Finding[], finding: Finding): void {
  findings.push(finding);
}

function findLineNumber(lines: string[], matcher: (line: string) => boolean, fallback = 1): number {
  const index = lines.findIndex(matcher);
  return index >= 0 ? index + 1 : fallback;
}

function isMarkdownTable(lines: string[]): boolean {
  const tableLines = lines.map((line) => line.trim()).filter((line) => line.length > 0);
  if (tableLines.length === 1 && /^_?None\._?$/u.test(tableLines[0])) {
    return true;
  }
  if (tableLines.length === 1 && N_A_PATTERN.test(tableLines[0])) {
    return true;
  }
  return tableLines.filter((line) => TABLE_ROW_PATTERN.test(line)).length >= 2;
}

function hasFencedTsBlock(lines: string[]): boolean {
  return lines.some((line, index) => {
    if (!/^```ts\s*$/u.test(line.trim())) {
      return false;
    }
    return lines.slice(index + 1).some((candidate) => /^```\s*$/u.test(candidate.trim()));
  });
}

function buildSectionRanges(lines: string[]): Map<string, SectionRange> {
  const headings = lines
    .map((line, index) => ({ line, index }))
    .filter((entry) => HEADING_PATTERN.test(entry.line));
  const ranges = new Map<string, SectionRange>();

  headings.forEach((heading, index) => {
    const nextHeadingIndex = headings[index + 1]?.index ?? lines.length;
    ranges.set(heading.line.trim(), {
      heading: heading.line.trim(),
      startLine: heading.index + 1,
      endLine: nextHeadingIndex,
      body: lines.slice(heading.index + 1, nextHeadingIndex),
    });
  });

  return ranges;
}

function extractTemplateHeadings(findings: Finding[]): Set<string> {
  try {
    const templateText = fs.readFileSync(TEMPLATE_PATH, 'utf8');
    return new Set(
      templateText
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => HEADING_PATTERN.test(line)),
    );
  } catch (error) {
    addFinding(findings, {
      check: 'linter-setup',
      severity: 'warn',
      file: 'Docs/plans/_template.md',
      line: 1,
      message: `Template load failed; using hardcoded heading list instead: ${
        error instanceof Error ? error.message : String(error)
      }`,
    });
    return new Set(HARD_CODED_REQUIRED_HEADINGS);
  }
}

function checkFrontmatter(file: string, text: string, lines: string[], findings: Finding[]): void {
  if (FRONTMATTER_RULES.every((pattern) => pattern.test(text))) {
    return;
  }

  addFinding(findings, {
    check: 'frontmatter',
    severity: 'error',
    file,
    line: 1,
    message: 'Missing required title / linear_issue / author / created / three_pillars metadata block.',
  });

  if (!/^> \*\*three_pillars:\*\*/mu.test(text)) {
    addFinding(findings, {
      check: 'frontmatter',
      severity: 'error',
      file,
      line: findLineNumber(lines, (line) => /^> \*\*title:\*\*/u.test(line), 1),
      message: 'Missing `three_pillars` metadata line.',
    });
  }
}

function checkRequiredHeadings(
  file: string,
  lines: string[],
  findings: Finding[],
  templateHeadings: Set<string>,
): Map<string, SectionRange> {
  const sections = buildSectionRanges(lines);
  for (const heading of templateHeadings) {
    if (heading === '## Blast Radius' || heading === '## New names') {
      continue; // conditional sections: kept in the template, never required
    }
    if (!sections.has(heading)) {
      addFinding(findings, {
        check: 'required-heading',
        severity: 'error',
        file,
        line: lines.length,
        message: `Missing required section heading: ${heading}`,
      });
    }
  }
  return sections;
}

function sectionHasMeaningfulContent(section: SectionRange | undefined): boolean {
  if (!section) {
    return false;
  }
  const contentLines = section.body.map((line) => line.trim()).filter((line) => line.length > 0);
  if (contentLines.length === 0) {
    return false;
  }
  if (contentLines.some((line) => N_A_PATTERN.test(line))) {
    return true;
  }
  return contentLines.some((line) => !line.startsWith('*') && !line.startsWith('<!--'));
}

function checkPillarSections(file: string, sections: Map<string, SectionRange>, findings: Finding[]): void {
  const pillars = [
    ['engine-pillar', '## Engine pillar'],
    ['content-pillar', '## Content pillar'],
    ['ui-pillar', '## UI pillar'],
  ] as const;

  for (const [check, heading] of pillars) {
    const section = sections.get(heading);
    if (!section) {
      addFinding(findings, {
        check,
        severity: 'error',
        file,
        line: 1,
        message: `Missing ${heading} section.`,
      });
      continue;
    }
    if (!sectionHasMeaningfulContent(section)) {
      addFinding(findings, {
        check: 'pillar-content',
        severity: 'error',
        file,
        line: section.startLine,
        message: `${heading} must contain content or an \`N/A — <reason>\` line.`,
      });
    }
  }
}

function checkWiringSection(
  file: string,
  text: string,
  sections: Map<string, SectionRange>,
  findings: Finding[],
): void {
  const section = sections.get('## Wiring');
  if (!section) {
    addFinding(findings, {
      check: 'wiring',
      severity: 'error',
      file,
      line: 1,
      message: 'Missing `## Wiring` section.',
    });
    return;
  }
  if (!text.includes('Docs/plans/wiring-checklist.md')) {
    addFinding(findings, {
      check: 'wiring',
      severity: 'error',
      file,
      line: section.startLine,
      message: 'Plan doc must reference `Docs/plans/wiring-checklist.md`.',
    });
  }
}

function checkTableSection(
  file: string,
  sections: Map<string, SectionRange>,
  heading: string,
  check: string,
  findings: Finding[],
): void {
  const section = sections.get(heading);
  if (!section) {
    addFinding(findings, {
      check,
      severity: 'error',
      file,
      line: 1,
      message: `Missing ${heading} section.`,
    });
    return;
  }
  if (!isMarkdownTable(section.body)) {
    addFinding(findings, {
      check,
      severity: 'error',
      file,
      line: section.startLine,
      message: `${heading} must contain a markdown table or an explicit \`N/A — <reason>\` / \`_None._\` line.`,
    });
  }
}

function checkTracingSection(file: string, sections: Map<string, SectionRange>, findings: Finding[]): void {
  const section = sections.get('## Tracing');
  if (!section) {
    addFinding(findings, {
      check: 'tracing',
      severity: 'error',
      file,
      line: 1,
      message: 'Missing `## Tracing` section.',
    });
    return;
  }
  const trimmed = section.body.map((line) => line.trim()).filter(Boolean);
  if (trimmed.some((line) => N_A_PATTERN.test(line)) || hasFencedTsBlock(section.body)) {
    return;
  }
  addFinding(findings, {
    check: 'tracing',
    severity: 'error',
    file,
    line: section.startLine,
    message: 'Tracing section must include a fenced `ts` block or an explicit `N/A — <reason>` line.',
  });
}

function checkCheckboxSection(
  file: string,
  sections: Map<string, SectionRange>,
  heading: string,
  check: string,
  minCheckboxes: number,
  findings: Finding[],
): void {
  const section = sections.get(heading);
  if (!section) {
    addFinding(findings, {
      check,
      severity: 'error',
      file,
      line: 1,
      message: `Missing ${heading} section.`,
    });
    return;
  }
  const checkboxCount = section.body.filter((line) => CHECKBOX_PATTERN.test(line.trim())).length;
  if (checkboxCount < minCheckboxes) {
    addFinding(findings, {
      check,
      severity: 'error',
      file,
      line: section.startLine,
      message: `${heading} must contain at least ${minCheckboxes} checkbox line(s).`,
    });
  }
}

function checkNfpTable(file: string, sections: Map<string, SectionRange>, findings: Finding[]): void {
  const section = sections.get('## NFP-compliance table');
  if (!section) {
    addFinding(findings, {
      check: 'nfp-table',
      severity: 'error',
      file,
      line: 1,
      message: 'Missing `## NFP-compliance table` section.',
    });
    return;
  }
  const dataRows = section.body
    .map((line) => line.trim())
    .filter((line) => /^\|\s*[1-7]\./u.test(line));
  if (dataRows.length !== REQUIRED_NFP_COUNT) {
    addFinding(findings, {
      check: 'nfp-table',
      severity: 'error',
      file,
      line: section.startLine,
      message: `NFP-compliance table must contain exactly ${REQUIRED_NFP_COUNT} numbered rows.`,
    });
  }
}

function checkCoordinationBlock(file: string, sections: Map<string, SectionRange>, findings: Finding[]): void {
  const section = sections.get('## Coordination block');
  if (!section) {
    addFinding(findings, {
      check: 'coordination-block',
      severity: 'error',
      file,
      line: 1,
      message: 'Missing `## Coordination block` section.',
    });
    return;
  }
  const body = section.body.join('\n');
  for (const key of REQUIRED_COORDINATION_KEYS) {
    if (!body.includes(`**${key}:**`)) {
      addFinding(findings, {
        check: 'coordination-block',
        severity: 'error',
        file,
        line: section.startLine,
        message: `Coordination block missing required key: ${key}.`,
      });
    }
  }
}

function checkBlastRadiusConditional(
  file: string,
  text: string,
  sections: Map<string, SectionRange>,
  findings: Finding[],
): void {
  const mentionsHighImpactFile = HIGH_IMPACT_FILES.some((candidate) => text.includes(candidate) || file.includes(candidate));
  if (!mentionsHighImpactFile || sections.has('## Blast Radius')) {
    return;
  }
  addFinding(findings, {
    check: 'blast-radius-conditional',
    severity: 'warn',
    file,
    line: 1,
    message: 'Plan mentions a named high-impact file but has no `## Blast Radius` section.',
  });
}

/**
 * Step 0.7 (THR-717): a plan touching a mapped subsystem must carry an
 * `## Interface impact` table. Honor-system gates decay in this repo (THR-686
 * gate theater), so the lint makes the checklist step nag mechanically.
 *
 * Matched on subsystem *aliases* rather than the formal names — a plan says
 * "war" or "armies", never "War, Armies & Battles". Word-boundary-anchored so
 * short aliases (`clock`, `mark`, `goal`) cannot match inside longer words.
 * Advisory, matching this lint's current overall status.
 */
function checkInterfaceImpactConditional(
  file: string,
  text: string,
  sections: Map<string, SectionRange>,
  findings: Finding[],
): void {
  if (sections.has('## Interface impact')) {
    return;
  }
  const haystack = text.toLowerCase();
  const matched = SUBSYSTEMS.filter((subsystem) =>
    subsystem.aliases
      .filter((alias) => !GENERIC_SUBSYSTEM_ALIASES.has(alias))
      .some((alias) => new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}\\b`, 'u').test(haystack)),
  ).map((subsystem) => subsystem.name);

  if (matched.length === 0) {
    return;
  }
  addFinding(findings, {
    check: 'interface-impact-conditional',
    severity: 'warn',
    file,
    line: 1,
    message:
      `Plan touches mapped subsystem(s) [${matched.slice(0, 3).join('; ')}${matched.length > 3 ? `; +${matched.length - 3} more` : ''}] ` +
      'but has no `## Interface impact` section. See Docs/canon/interface-map.md (design workflow Step 0.7).',
  });
}

function checkPlanSize(file: string, lines: string[], findings: Finding[]): void {
  // A trailing newline yields one empty last element; it is not a line of the doc.
  const lineCount = lines.length > 0 && lines[lines.length - 1] === '' ? lines.length - 1 : lines.length;
  if (lineCount <= PLAN_SIZE_WARN_LINES) return;
  const docDate = PLAN_DOC_DATE_PATTERN.exec(file)?.[1];
  if (docDate === undefined) return;
  if (PLAN_SIZE_EXEMPT_PATTERN.test(lines.slice(0, PLAN_SIZE_EXEMPT_SCAN_LINES).join('\n'))) return;

  const grandfathered = docDate < PLAN_SIZE_ENFORCED_FROM;
  if (lineCount > PLAN_SIZE_FAIL_LINES && !grandfathered) {
    addFinding(findings, {
      check: 'plan-size',
      severity: 'error',
      blocking: true,
      file,
      line: 1,
      message:
        `Plan doc is ${lineCount} lines (cap ${PLAN_SIZE_FAIL_LINES}). A slice plan states goal, the three pillars, ` +
        'files touched and Done-when — cut restated canon and post-decision option surveys, split the slice, or add ' +
        `\`Plan-size-exempt: <reason>\` in the first ${PLAN_SIZE_EXEMPT_SCAN_LINES} lines for a multi-slice programme doc.`,
    });
    return;
  }
  addFinding(findings, {
    check: 'plan-size',
    severity: 'warn',
    file,
    line: 1,
    message:
      `Plan doc is ${lineCount} lines (aim for ≤${PLAN_SIZE_WARN_LINES}` +
      `${grandfathered ? '; dated before the cap, so not blocking' : `; blocking above ${PLAN_SIZE_FAIL_LINES}`}).`,
  });
}

let codeIndex: CodeIndex | null = null;
/** One index per run (THR-2273) — built on the first doc that names code, reused after. */
function getCodeIndex(): CodeIndex {
  codeIndex ??= buildCodeIndex(repoRoot);
  return codeIndex;
}

const codeRefTally = { unresolved: 0, collisions: 0, docs: 0 };

/** THR-2273 — warn by default, error under `--strict`; never blocking. */
function checkCodeReferences(file: string, lines: string[], strict: boolean, findings: Finding[]): void {
  codeRefTally.docs += 1;
  for (const hit of checkCodeRefs(lines, repoRoot, getCodeIndex)) {
    if (hit.check === 'code-ref-collision') codeRefTally.collisions += 1;
    else codeRefTally.unresolved += 1;
    addFinding(findings, {
      check: hit.check,
      severity: strict ? 'error' : 'warn',
      file,
      line: hit.line,
      message: hit.message,
    });
  }
}

function lintFile(repoPath: string, templateHeadings: Set<string>, findings: Finding[], strict = false): void {
  const absPath = toAbsolutePath(repoPath);
  let text: string;
  try {
    text = fs.readFileSync(absPath, 'utf8');
  } catch (error) {
    addFinding(findings, {
      check: 'file-read',
      severity: 'warn',
      file: repoPath,
      line: 1,
      message: `Unable to read file: ${error instanceof Error ? error.message : String(error)}`,
    });
    return;
  }

  if (text.trim().length === 0) {
    addFinding(findings, {
      check: 'empty-file',
      severity: 'error',
      file: repoPath,
      line: 1,
      message: 'Plan doc is empty.',
    });
    return;
  }

  const lines = text.split(/\r?\n/u);
  checkPlanSize(repoPath, lines, findings);
  checkFrontmatter(repoPath, text, lines, findings);
  const sections = checkRequiredHeadings(repoPath, lines, findings, templateHeadings);
  checkPillarSections(repoPath, sections, findings);
  checkWiringSection(repoPath, text, sections, findings);
  checkTableSection(repoPath, sections, '## Constants table', 'constants-table', findings);
  checkTracingSection(repoPath, sections, findings);
  checkTableSection(repoPath, sections, '## Fail-soft table', 'fail-soft-table', findings);
  checkCheckboxSection(repoPath, sections, '## Three-pillar check', 'three-pillar-check', 4, findings);
  checkCheckboxSection(repoPath, sections, '## Vision audit', 'vision-audit', 2, findings);
  checkCheckboxSection(repoPath, sections, '## Rulebook impact', 'rulebook-impact', 2, findings);
  checkNfpTable(repoPath, sections, findings);
  checkCheckboxSection(repoPath, sections, '## Done when', 'done-when', 1, findings);
  checkCoordinationBlock(repoPath, sections, findings);
  checkBlastRadiusConditional(repoPath, text, sections, findings);
  checkInterfaceImpactConditional(repoPath, text, sections, findings);
  checkCodeReferences(repoPath, lines, strict, findings);
}

/**
 * With no path and no mode flag, the bare command lints staged (or, failing that,
 * changed) plan docs — the same set the pre-commit hook lints (THR-984). The old
 * default, `paths`, read only CLI arguments, so the documented bare form linted
 * zero files and printed a clean-looking `skipped` whatever the tree held
 * (impediment #409).
 */
function parseCli(argv: readonly string[]): {
  strict: boolean;
  mode: CandidateMode;
  paths: string[];
  defaultedToStaged: boolean;
} {
  let strict = false;
  let mode: CandidateMode | null = null;
  const paths: string[] = [];

  for (const arg of argv) {
    if (arg === STRICT_FLAG) {
      strict = true;
      continue;
    }
    if (arg === '--staged') {
      mode = 'staged';
      continue;
    }
    if (arg === '--all') {
      mode = 'all';
      continue;
    }
    paths.push(normalizeRepoPath(arg));
  }

  if (mode === null && paths.length === 0) {
    return { strict, mode: 'staged', paths, defaultedToStaged: true };
  }
  return { strict, mode: mode ?? 'paths', paths, defaultedToStaged: false };
}

function collectTargetFiles(
  mode: CandidateMode,
  cliPaths: string[],
): { targets: string[]; waived: string[]; gitSource: GitCandidateSource | null } {
  const fromGit = mode === 'staged' ? collectCandidateFilesFromGit() : null;
  const sourceFiles = mode === 'all' ? collectAllPlanFiles() : fromGit ? fromGit.files : cliPaths;

  const planDocs = sourceFiles
    .map((file) => normalizeRepoPath(file))
    .filter((file, index, all) => file.length > 0 && all.indexOf(file) === index)
    .filter((file) => file.startsWith(PLAN_DOC_PREFIX) && file.endsWith('.md'))
    .filter((file) => fs.existsSync(toAbsolutePath(file)));

  // Waived docs are reported separately from "found nothing" (THR-755 row 1): both
  // used to print `skipped (no candidate files found)`, so a working exemption and a
  // mistyped path were indistinguishable — and the exemptions this row added could
  // not be verified from the gate's own output.
  const targets: string[] = [];
  const waived: string[] = [];
  for (const file of planDocs) {
    if (shouldSkipPlanDoc(file) || isPlanDocExempt(file)) waived.push(file);
    else targets.push(file);
  }

  return { targets, waived, gitSource: fromGit?.source ?? null };
}

function printFindings(findings: Finding[], strict: boolean): number {
  if (findings.length === 0) {
    console.log('lint:plan-doc passed (no findings).');
    return 0;
  }

  const errors = findings.filter((finding) => finding.severity === 'error');
  const warns = findings.filter((finding) => finding.severity === 'warn');

  for (const finding of findings) {
    const level = finding.severity.toUpperCase();
    const location = `${finding.file}${finding.line ? `:${finding.line}` : ''}`;
    console.log(`[${level}] ${finding.check} ${location} ${finding.message}`);
  }

  console.log(`lint:plan-doc completed for ${findings.length} finding(s) across ${errors.length} error(s) and ${warns.length} warning(s).`);
  if (findings.some((finding) => finding.blocking)) return 1;
  return strict && errors.length > 0 ? 1 : 0;
}

function main(): number {
  const { strict, mode, paths, defaultedToStaged } = parseCli(process.argv.slice(2));
  if (defaultedToStaged) {
    console.log('lint:plan-doc: no paths given — linting as --staged (staged files, else working-tree changes, else the last commit).');
  }
  const { targets: targetFiles, waived, gitSource } = collectTargetFiles(mode, paths);
  if (gitSource) console.log(`lint:plan-doc: candidates from ${gitSource}.`);

  if (waived.length > 0) {
    console.log(`lint:plan-doc waived ${waived.length} doc(s) (skip pattern or \`lint_plan_doc: exempt\`):`);
    for (const file of waived) console.log(`  - ${file}`);
  }

  if (targetFiles.length === 0) {
    const reason =
      waived.length > 0
        ? 'every candidate is waived'
        : mode === 'all'
          ? `no files matched ${PLAN_DOC_GLOB}`
          : mode === 'staged'
            ? `no plan doc among ${gitSource ?? 'git changes'}${gitSource === 'staged files' ? ' (unstaged edits are not considered while anything is staged)' : ''}`
            : `none of the ${paths.length} given path(s) is an existing ${PLAN_DOC_GLOB} file`;
    console.log(`lint:plan-doc skipped (${reason}).`);
    return 0;
  }

  const findings: Finding[] = [];
  const templateHeadings = extractTemplateHeadings(findings);

  for (const file of targetFiles) {
    lintFile(file, templateHeadings, findings, strict);
  }

  const code = printFindings(findings, strict);
  console.log(
    `lint:plan-doc code-refs: ${codeRefTally.unresolved} unresolved, ${codeRefTally.collisions} collision(s) across ${codeRefTally.docs} doc(s).`,
  );
  return code;
}

process.exit(main());
