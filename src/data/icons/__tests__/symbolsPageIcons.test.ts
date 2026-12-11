/**
 * The symbol page at /symbols/ (public/symbols/) draws every pictogram from
 * public/symbols/icons.json. This keeps that file equal to the registry, so the
 * page never shows a list the game no longer has. Fix: `npm run symbols:icons`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ICON_REGISTRY } from '../iconRegistry';

interface PageIcon {
  name: string;
  meaning: string;
  viewBox: string;
  paths: { d: string; opacity?: number }[];
}

describe('symbol page pictograms', () => {
  it('match the icon registry (run `npm run symbols:icons` to refresh)', () => {
    const file = resolve(__dirname, '../../../../public/symbols/icons.json');
    const page = JSON.parse(readFileSync(file, 'utf8')) as PageIcon[];
    const registry = Object.entries(ICON_REGISTRY).map(([name, e]) => ({
      name,
      meaning: e.meaning,
      viewBox: e.shape.viewBox,
      paths: e.shape.paths.map((p) => ({ ...p })),
    }));
    expect(page.map(({ name, meaning, viewBox, paths }) => ({ name, meaning, viewBox, paths }))).toEqual(registry);
  });
});
