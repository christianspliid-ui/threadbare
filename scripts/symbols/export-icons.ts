// Writes every pictogram in the icon registry to public/symbols/icons.json, so the
// symbol page at /symbols/ draws the game's real list. Run: npm run symbols:icons
// `iconsJson.test.ts` fails when the file and the registry disagree.
import { writeFileSync } from 'fs';
import { ICON_REGISTRY } from '../../src/data/icons/iconRegistry';

const OUT = 'public/symbols/icons.json';
const rows = Object.entries(ICON_REGISTRY).map(([name, entry]) => ({
  name,
  meaning: entry.meaning,
  viewBox: entry.shape.viewBox,
  paths: entry.shape.paths,
  src: entry.source.family,
}));
writeFileSync(OUT, JSON.stringify(rows) + '\n');
console.log(`symbols: ${rows.length} pictograms written to ${OUT}`);
