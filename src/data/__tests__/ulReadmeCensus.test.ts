/**
 * UL README census guard (THR-2271, discharges THR-959).
 *
 * The README footer used to carry a hand-typed tally that was caught stale five-plus
 * times — and an index-coverage line that was, in its own words, "an assertion, not a
 * guard". Both are now machine-checked against the shards:
 *
 *   1. The stated term count and per-status split equal a count of `**Status:**` lines.
 *   2. The stated per-shard census equals the `### ` heading count of each shard.
 *   3. Every shard heading has an index row, and every index anchor resolves to a
 *      heading — both directions. `band-fragment` is shard-crossing and carries one row
 *      per shard, so rows are compared as `Shard.md#anchor`, never by bare slug.
 *   4. The stated "Index coverage: N of N" equals the measured heading and row counts.
 *
 * The footer line that carries the numbers starts `*Census:` — edit the numbers there
 * when a term is seated; this test says which one is wrong.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

import { UL_DIR, UL_README, ulShardFiles, shardHeadings, shardAnchors } from './ulGlossary';

const readme = fs.readFileSync(path.join(UL_DIR, UL_README), 'utf-8');

/** Index rows: `- **[Term](./Shard.md#anchor)** — …`. Anchors match `[a-z0-9_-]+` (three carry an underscore). */
function indexRows(): string[] {
  const rows: string[] = [];
  for (const line of readme.split(/\r?\n/)) {
    const m = /^- \*\*\[[^\]]+\]\(\.\/([A-Za-z0-9-]+\.md)#([a-z0-9_-]+)\)\*\*/.exec(line);
    if (m) rows.push(`${m[1]}#${m[2]}`);
  }
  return rows;
}

/** The census footer line, parsed into its stated numbers. */
function statedCensus() {
  const line = readme.split(/\r?\n/).find(l => l.startsWith('*Census:'));
  expect(line, 'README footer has no `*Census:` line').toBeDefined();
  const terms = /\*\*(\d+) terms:([^*]+)\*\*/.exec(line!);
  expect(terms, 'Census line has no `**N terms: …**` span').not.toBeNull();
  const statuses: Record<string, number> = {};
  for (const [, n, name] of terms![2].matchAll(/(\d+) ([a-z]+)/g)) statuses[name] = Number(n);
  const perShardText = /per-shard: ([^;]+);/.exec(line!)?.[1] ?? '';
  const perShard: Record<string, number> = {};
  for (const [, name, n] of perShardText.matchAll(/([A-Za-z]+) (\d+)/g)) perShard[`${name}.md`] = Number(n);
  const coverage = /index coverage: \*\*(\d+) of (\d+)\*\*/.exec(line!);
  return {
    total: Number(terms![1]),
    statuses,
    perShard,
    covered: coverage ? Number(coverage[1]) : NaN,
    of: coverage ? Number(coverage[2]) : NaN,
  };
}

describe('UL README census (THR-2271)', () => {
  it('states the term count and status split the shards actually hold', () => {
    const measured: Record<string, number> = {};
    let total = 0;
    for (const shard of ulShardFiles()) {
      for (const l of fs.readFileSync(path.join(UL_DIR, shard), 'utf-8').split(/\r?\n/)) {
        const m = /^\*\*Status:\*\* ([A-Za-z]+)/.exec(l);
        if (m) { measured[m[1]] = (measured[m[1]] ?? 0) + 1; total++; }
      }
    }
    const stated = statedCensus();
    expect({ total: stated.total, ...stated.statuses }, 'README census vs `**Status:**` lines')
      .toEqual({ total, ...measured });
  });

  it('states the per-shard census the shards actually hold', () => {
    const measured: Record<string, number> = {};
    for (const shard of ulShardFiles()) measured[shard] = shardHeadings(shard).length;
    expect(statedCensus().perShard, 'README per-shard census vs `### ` headings').toEqual(measured);
  });

  it('indexes every shard heading, and every index row resolves (both directions)', () => {
    const headings = ulShardFiles().flatMap(s => [...shardHeadingSlugs(s)].map(a => `${s}#${a}`));
    const rows = indexRows();
    expect(new Set(rows).size, 'duplicate index rows').toBe(rows.length);
    const rowSet = new Set(rows);
    const headingSet = new Set(headings);
    expect(headings.filter(h => !rowSet.has(h)), 'shard headings with no index row').toEqual([]);
    expect(rows.filter(r => !headingSet.has(r)), 'index rows with no shard heading (dead anchors)').toEqual([]);
  });

  it('states the index coverage that was measured', () => {
    const headingCount = ulShardFiles().reduce((n, s) => n + shardAnchors(s).size, 0);
    const stated = statedCensus();
    expect({ covered: stated.covered, of: stated.of }, 'README "index coverage: N of N"')
      .toEqual({ covered: indexRows().length, of: headingCount });
  });
});

function shardHeadingSlugs(shard: string): Set<string> {
  return shardAnchors(shard);
}
