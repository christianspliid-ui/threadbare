// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A seed's label is read by the player twice: on the ending's "Path" row and over the scene it
 * plants. About sixty were design notes ("Guild reform and institutional overhaul",
 * `mc_extraction_reprisal_talks`), found on an ending on 2027-01-02.
 */
const NOTE_WORDS = /\b(target|counterparty|follow-up|encounter|escalation|institutional|diversification|intelligence gathering|leverage|operatives|alliance opportunity|critical mass|renegotiat\w+|countermovement|counter-movement|warrants?)\b/i;
const CODE_NAME = /^[a-z0-9]+(_[a-z0-9]+)+$/;

function dataFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return e.name === '__tests__' ? [] : dataFiles(join(dir, e.name));
    return e.name.endsWith('.ts') ? [join(dir, e.name)] : [];
  });
}

describe('what a story plants is told as story', () => {
  it('no label reads like a design note or a code name', () => {
    const labels = dataFiles(join(process.cwd(), 'src/data')).flatMap(f =>
      [...readFileSync(f, 'utf8').matchAll(/seedLabel: '((?:[^'\\]|\\.)+)'/g)].map(m => m[1]));
    expect(labels.length).toBeGreaterThan(200);
    expect(labels.filter(l => NOTE_WORDS.test(l) || CODE_NAME.test(l))).toEqual([]);
  });
});
