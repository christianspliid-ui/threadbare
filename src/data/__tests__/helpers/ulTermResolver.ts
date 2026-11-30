/**
 * Shared test helper: does a registry's `ulTerm` (`<Shard>.md#<anchor>`) resolve to a
 * real `### ` heading in a real UL shard? (THR-2272.)
 *
 * The slug rule is the one `contentObjects.test.ts` guard E uses (lowercase, drop
 * everything but `a-z0-9`, space and hyphen, spaces to hyphens), lifted here so a
 * registry test can reuse it instead of carrying its own copy.
 */
import fs from 'node:fs';
import path from 'node:path';

const UL_DIR = path.resolve(__dirname, '..', '..', '..', '..', 'Docs', 'ubiquitous-language');

/** A UL shard heading's anchor. */
export function ulAnchorOf(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');
}

const shardCache = new Map<string, Set<string> | null>();

function shardAnchors(shard: string): Set<string> | null {
  if (!shardCache.has(shard)) {
    const file = path.join(UL_DIR, shard);
    shardCache.set(
      shard,
      fs.existsSync(file)
        ? new Set(
            fs.readFileSync(file, 'utf-8').split('\n')
              .filter((line) => line.startsWith('### '))
              .map((line) => ulAnchorOf(line.slice(4))),
          )
        : null,
    );
  }
  return shardCache.get(shard) ?? null;
}

/** Why `ulTerm` does not resolve, or `null` when it does. */
export function ulTermProblem(ulTerm: string): string | null {
  const [shard, anchor, extra] = ulTerm.split('#');
  if (!shard || !anchor || extra !== undefined) return `malformed ulTerm '${ulTerm}'`;
  const anchors = shardAnchors(shard);
  if (!anchors) return `no shard ${shard}`;
  if (!anchors.has(anchor)) return `${shard} has no heading anchored '${anchor}'`;
  return null;
}
