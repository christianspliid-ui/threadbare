/**
 * Dashboard collector: what is written. A static read of the content tables,
 * no world is run. Writes one JSON file the dashboards read.
 *
 *   node .cache/dashboard/collect-static.mjs --out .cache/dashboard/static.json
 *
 * The loss and promise counts follow `npm run census:losses` and
 * `npm run census:promises`; keep the three in step when one changes.
 */
import * as fs from 'fs';
import * as path from 'path';
import { UNIFIED_ACTION_TEMPLATES, LOCATION_BRANCHING_ENCOUNTER_TEMPLATES, isEncounterShapedTemplate } from '../../src/data/unified-action-templates';
import { applyAftermathOutcomeBand, isWinShapedVariant } from '../../src/types/unifiedAction';
import { resolveAll } from '../../src/engine/contentCensus/adapters';
import { buildReport } from '../../src/engine/contentCensus/matrix';
import { isRoutineTemplate } from '../../src/engine/attentionCadence';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Strings shorter than this are ids and labels, not prose. */
const PROSE_MIN_CHARS = 40;

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const out = arg('--out') ?? '.cache/dashboard/static.json';
const inc = (o: Record<string, number>, k: string, by = 1) => { o[k] = (o[k] ?? 0) + by; };
const isNode = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function walkStrings(value: unknown, visit: (s: string) => void): void {
  if (typeof value === 'string') visit(value);
  else if (Array.isArray(value)) for (const v of value) walkStrings(v, visit);
  else if (isNode(value)) for (const v of Object.values(value)) walkStrings(v, visit);
}
function plantsSequel(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(plantsSequel);
  if (!isNode(value)) return false;
  if (value.kind === 'encounter_seed') return true;
  return Object.values(value).some(plantsSequel);
}
function countSteps(steps: unknown): { steps: number; forks: number } {
  const list = Array.isArray(steps) ? steps : [];
  const forks = list.filter(v => isNode(v) && 'branchOnStep' in v).length;
  return { steps: list.length, forks };
}

// ─── Every template once ──────────────────────────────────────────
const seen = new Set<string>();
const all = [...UNIFIED_ACTION_TEMPLATES, ...LOCATION_BRANCHING_ENCOUNTER_TEMPLATES].filter((t) => {
  if (seen.has(t.id)) return false;
  seen.add(t.id);
  return true;
}) as any[];
const scenes = all.filter(t => isEncounterShapedTemplate(t));
const verbs = all.filter(t => !isEncounterShapedTemplate(t));

const familyOf = (id: string): string => {
  const parts = id.split('.');
  if (parts[0] === 'encounter' && parts.length > 2) return `encounter.${parts[1]}`;
  if (parts[0] === 'reputation') return 'reputation';
  return parts.length > 1 ? parts[0] : 'other';
};

interface SceneRow {
  id: string; name: string; family: string; reach: string; scale: string; rarity: string; attention: string;
  routine: boolean; drawable: boolean; steps: number; forks: number; words: number;
  hasEnding: boolean; lossPaths: number; lossOwn: number; lossEmpty: number; lossBorrowed: number;
  promises: number; promisesKept: number; followUps: number; followUpsPlanting: number;
}

const rows: SceneRow[] = [];
const byReach: Record<string, number> = {};
const byScale: Record<string, number> = {};
const byFamily: Record<string, number> = {};
const byRarity: Record<string, number> = {};
const reachScale: Record<string, Record<string, number>> = {};
let totalWords = 0;

for (const t of scenes) {
  let words = 0;
  walkStrings({ steps: t.steps, aftermath: t.aftermathConfig, description: t.description, name: t.name }, (s) => {
    if (s.length < PROSE_MIN_CHARS || !s.includes(' ')) return;
    words += s.trim().split(/\s+/).length;
  });
  totalWords += words;

  // Loss endings, as census:losses sorts them.
  let lossPaths = 0; let lossOwn = 0; let lossEmpty = 0; let lossBorrowed = 0;
  const config = t.aftermathConfig;
  if (config) {
    const variants: Array<any> = [...Object.values(config.variants ?? {}).filter(Boolean), ...(config.fallback ? [config.fallback] : [])];
    for (const variant of variants) {
      try {
        const band = variant.byOutcome?.failure;
        const resolved = applyAftermathOutcomeBand(variant, 'failure');
        const effects = (variant.outcomeEffects ?? t.outcomeEffects)?.failure ?? [];
        const changes = resolved.changes.length + effects.length;
        lossPaths++;
        if (changes === 0) lossEmpty++;
        else if (band?.changes || effects.length > 0) lossOwn++;
        else if (isWinShapedVariant(variant)) lossBorrowed++;
      } catch { /* a variant the helper cannot read is left uncounted */ }
    }
  }

  // Promises, as census:promises sorts them.
  let promises = 0; let promisesKept = 0; let followUps = 0; let followUpsPlanting = 0;
  const templateKeeps = plantsSequel(t.outcomeEffects);
  const endings = (value: unknown) => {
    if (Array.isArray(value)) { for (const v of value) endings(v); return; }
    if (!isNode(value)) return;
    const changes = Array.isArray(value.changes) ? value.changes.filter(isNode) : [];
    const reactions = Array.isArray(value.reactions) ? value.reactions.filter(isNode) : [];
    if (changes.length > 0 || reactions.length > 0) {
      const hooks = changes.filter(c => c.kind === 'future_hook' && c.concept === undefined && c.concepts === undefined).length;
      const planting = reactions.filter(plantsSequel).length;
      followUps += reactions.length;
      followUpsPlanting += planting;
      if (hooks > 0) {
        promises++;
        if (templateKeeps || planting > 0 || plantsSequel(value.effects) || plantsSequel(value.outcomeEffects)) promisesKept++;
      }
    }
    for (const [key, child] of Object.entries(value)) if (key !== 'changes' && key !== 'reactions') endings(child);
  };
  endings(t);

  const { steps, forks } = countSteps(t.steps);
  let routine = false;
  try { routine = Boolean(isRoutineTemplate(t.id)); } catch { routine = Boolean(t.routine); }
  const row: SceneRow = {
    id: t.id, name: String(t.name ?? t.id), family: familyOf(t.id), reach: String(t.reach ?? 'none'), scale: String(t.scale ?? 'none'),
    rarity: String(t.rarityTier ?? 'none'), attention: String(t.intrinsicTier ?? 'none'), routine, drawable: t.drawable !== false,
    steps, forks, words, hasEnding: Boolean(config), lossPaths, lossOwn, lossEmpty, lossBorrowed,
    promises, promisesKept, followUps, followUpsPlanting,
  };
  rows.push(row);
  inc(byReach, row.reach); inc(byScale, row.scale); inc(byFamily, row.family); inc(byRarity, row.rarity);
  inc((reachScale[row.reach] ??= {}), row.scale);
}

// ─── God cards and other verbs ────────────────────────────────────
const cards = verbs.filter(t => t.progression);
const cardStages: Record<string, number> = {};
const cardSpheres: Record<string, number> = {};
const cardHow: Record<string, number> = {};
for (const c of cards) {
  inc(cardStages, String(c.progression.tier ?? 'unknown'));
  inc(cardHow, c.progression.offer === 'gift' ? `gift by ${c.progression.giftBy ?? 'beat'}` : String(c.progression.offer ?? 'unknown'));
  const sphere = c.sphereAffinity ?? c.sphere ?? c.primarySphere;
  for (const s of Array.isArray(sphere) ? sphere : [sphere ?? 'none']) inc(cardSpheres, String(s));
}

// ─── The reach by scale census the repo already keeps ─────────────
let census: any = null;
try {
  const report = buildReport(new Date().toISOString().slice(0, 10), resolveAll());
  census = { summary: report.summary, deserts: report.desertList.slice(0, 40), empty: report.emptyList.slice(0, 60) };
} catch (e) {
  census = { error: String(e).slice(0, 300) };
}

const sum = (f: (r: SceneRow) => number) => rows.reduce((a, r) => a + f(r), 0);
const result = {
  measuredAt: new Date().toISOString(),
  templates: all.length,
  scenes: {
    total: rows.length,
    story: rows.filter(r => !r.routine).length,
    routine: rows.filter(r => r.routine).length,
    notDrawable: rows.filter(r => !r.drawable).length,
    withEnding: rows.filter(r => r.hasEnding).length,
    words: totalWords,
    byReach, byScale, byFamily, byRarity, reachScale,
    stepsHist: [1, 2, 3, 4, 5, 6].map(n => rows.filter(r => (n === 6 ? r.steps >= 6 : r.steps === n)).length),
    withFork: rows.filter(r => r.forks > 0).length,
    loss: { paths: sum(r => r.lossPaths), own: sum(r => r.lossOwn), empty: sum(r => r.lossEmpty), borrowed: sum(r => r.lossBorrowed) },
    promises: { made: sum(r => r.promises), kept: sum(r => r.promisesKept), followUps: sum(r => r.followUps), followUpsPlanting: sum(r => r.followUpsPlanting) },
    rows,
  },
  verbs: { total: verbs.length, godCards: cards.length, cardStages, cardSpheres, cardHow },
  census,
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result));
console.error(`[dashboard] static: ${rows.length} scenes (${result.scenes.story} story), ${totalWords} words, ${cards.length} god cards → ${out}`);
process.exit(0);
