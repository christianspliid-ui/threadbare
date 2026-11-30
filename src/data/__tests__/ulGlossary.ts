/**
 * Shared glossary reader for the registry guards (THR-2271).
 *
 * Not a test file (no `.test.` in the name): `worldObjects.test.ts`,
 * `contentObjects.test.ts` and `ulReadmeCensus.test.ts` all need to ask "does this
 * `Shard.md#anchor` resolve to a real `### ` heading?", and a hand-copied slugifier
 * is the failure the UL README warns about. The slug rule is `slugifyHeading` from the
 * dashboard generator — the one the README index itself is written against.
 */
import * as fs from 'fs';
import * as path from 'path';
import { slugifyHeading } from '../../../scripts/generate-ul-dashboard-data';

export const UL_DIR = path.resolve(__dirname, '..', '..', '..', 'Docs', 'ubiquitous-language');
export const UL_README = 'README.md';

/** Every `*.md` in the glossary folder except the index. */
export function ulShardFiles(): string[] {
  return fs.readdirSync(UL_DIR).filter(f => f.endsWith('.md') && f !== UL_README).sort();
}

/** The `### ` heading lines of one shard, in order. */
export function shardHeadings(shard: string): string[] {
  return fs.readFileSync(path.join(UL_DIR, shard), 'utf-8').split(/\r?\n/)
    .filter(l => l.startsWith('### ')).map(l => l.slice(4).trim());
}

const anchorCache = new Map<string, Set<string>>();
/** Slugified heading anchors of one shard (empty set if the shard does not exist). */
export function shardAnchors(shard: string): Set<string> {
  let anchors = anchorCache.get(shard);
  if (!anchors) {
    anchors = fs.existsSync(path.join(UL_DIR, shard))
      ? new Set(shardHeadings(shard).map(slugifyHeading))
      : new Set<string>();
    anchorCache.set(shard, anchors);
  }
  return anchors;
}

/**
 * The rows whose `ulTerm` does not resolve. A `ulTerm` is `Shard.md#anchor`, with the
 * anchor matched as `[a-z0-9_-]+` (three seated terms carry an underscore).
 */
export function unresolvedUlTerms(rows: ReadonlyArray<{ id: string; ulTerm: string }>): string[] {
  const broken: string[] = [];
  for (const { id, ulTerm } of rows) {
    const m = /^([A-Za-z0-9-]+\.md)#([a-z0-9_-]+)$/.exec(ulTerm);
    if (!m) { broken.push(`${id}: malformed ulTerm '${ulTerm}'`); continue; }
    const [, shard, anchor] = m;
    if (!fs.existsSync(path.join(UL_DIR, shard))) { broken.push(`${id}: no shard ${shard}`); continue; }
    if (!shardAnchors(shard).has(anchor)) broken.push(`${id}: ${shard} has no heading anchored '${anchor}'`);
  }
  return broken;
}
