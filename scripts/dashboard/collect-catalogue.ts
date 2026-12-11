// What the Codex (the player's reference book) and the CMS (the content browser at
// /?view=cms) hold, read from the same registries those two screens draw from.
//
//   node .cache/dashboard/collect-catalogue.mjs --out .cache/dashboard/catalogue.json
//
// The dashboards set this beside what three worlds actually used, so a Codex entry
// nothing ever made, and a CMS dataset no dashboard reads, both show up by name.

import * as fs from 'fs';
import { CONTENT_REGISTRY } from '../../src/components/CMS/registry';
import { getAllCodexEntries, getCodexCategories } from '../../src/components/Codex/codexRegistry';

const argv = process.argv.slice(2);
const out = argv[argv.indexOf('--out') + 1] ?? '.cache/dashboard/catalogue.json';

/** Rows in a dataset: an array's length, a record's keys. */
const sizeOf = (data: unknown): number =>
  Array.isArray(data) ? data.length : data && typeof data === 'object' ? Object.keys(data as object).length : 0;

const words = (data: unknown): number => {
  let n = 0;
  const walk = (v: unknown, depth: number): void => {
    if (depth > 6) return;
    if (typeof v === 'string') { if (v.includes(' ')) n += v.split(/\s+/).length; } else if (Array.isArray(v)) for (const x of v) walk(x, depth + 1);
    else if (v && typeof v === 'object') for (const x of Object.values(v as object)) walk(x, depth + 1);
  };
  try { walk(data, 0); } catch { /* a dataset that cannot be walked counts no words */ }
  return n;
};

const codexEntries = getAllCodexEntries().map(e => ({
  id: e.id, name: e.name, category: e.category, subcategory: e.subcategory, tier: e.tier,
  starter: Boolean(e.isStarter), hasArt: Boolean(e.imageAssetPath), hasFlavor: Boolean(e.flavorText), hasSummary: Boolean(e.summary),
}));
const codexCategories = getCodexCategories().map(c => ({ id: c.id, label: c.label, subcategories: c.subcategories.map(s => ({ id: s.id, label: s.label, count: s.count })) }));

const cms = CONTENT_REGISTRY.map(e => ({
  id: e.id, label: e.label, category: e.category, viewer: e.viewer, entries: sizeOf(e.data),
  words: e.viewer === 'prose' || e.viewer === 'record' || e.viewer === 'table' ? words(e.data) : 0,
  sourceFile: e.sourceFile ?? '',
}));

fs.writeFileSync(out, JSON.stringify({ codex: { entries: codexEntries, categories: codexCategories }, cms }));
console.error(`[catalogue] codex ${codexEntries.length} entries in ${codexCategories.length} categories, cms ${cms.length} datasets`);
