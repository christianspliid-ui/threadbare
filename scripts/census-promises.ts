/**
 * Promise census: endings that open a thread forward and plant nothing to bring it back.
 *
 * A static read of every encounter template. An ending that shows a `future_hook`
 * row ("a way held open") or offers a follow-up choice is a promise to the player.
 * It is kept only when something in that ending plants a sequel (`encounter_seed`).
 * `npm run census:agency` follows the planted ones through a played run.
 *
 * Usage:
 *   npm run census:promises            # totals and the worst templates
 *   npm run census:promises -- --all   # every unkept ending
 */
import { UNIFIED_ACTION_TEMPLATES, LOCATION_BRANCHING_ENCOUNTER_TEMPLATES } from '../src/data/unified-action-templates';

/** The effect kind that brings a later scene. */
const SEQUEL_EFFECT = 'encounter_seed';
/** The row kind that tells the player something is held open. */
const PROMISE_ROW = 'future_hook';
/** How many templates the short report lists. */
const WORST_LISTED = 25;

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Does anything under this value carry an effect of the sequel kind? */
function plantsSequel(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(plantsSequel);
  if (!isNode(value)) return false;
  if (value.kind === SEQUEL_EFFECT) return true;
  return Object.values(value).some(plantsSequel);
}

interface Ending { readonly templateId: string; readonly hooks: string[]; readonly reactions: number; readonly reactionsPlanting: number; readonly kept: boolean }

/** Every object that looks like an ending: it carries `changes` or `reactions`. */
function endingsOf(templateId: string, value: unknown, out: Ending[]): void {
  if (Array.isArray(value)) { for (const v of value) endingsOf(templateId, v, out); return; }
  if (!isNode(value)) return;
  const changes = Array.isArray(value.changes) ? value.changes.filter(isNode) : [];
  const reactions = Array.isArray(value.reactions) ? value.reactions.filter(isNode) : [];
  if (changes.length > 0 || reactions.length > 0) {
    // A row that points at a named thing (an ambition, a place) is already kept by that thing.
    const hooks = changes.filter(c => c.kind === PROMISE_ROW && c.concept === undefined && c.concepts === undefined)
      .map(c => String(c.title ?? c.id ?? 'untitled'));
    const reactionsPlanting = reactions.filter(plantsSequel).length;
    out.push({
      templateId, hooks, reactions: reactions.length, reactionsPlanting,
      kept: reactionsPlanting > 0 || plantsSequel(value.effects) || plantsSequel(value.outcomeEffects),
    });
  }
  for (const [key, child] of Object.entries(value)) {
    if (key !== 'changes' && key !== 'reactions') endingsOf(templateId, child, out);
  }
}

const seen = new Set<string>();
const endings: Ending[] = [];
for (const template of [...UNIFIED_ACTION_TEMPLATES, ...LOCATION_BRANCHING_ENCOUNTER_TEMPLATES]) {
  if (seen.has(template.id)) continue;
  seen.add(template.id);
  const own: Ending[] = [];
  endingsOf(template.id, template, own);
  // A template-level outcome table that plants a sequel keeps every ending of the template.
  const templateKeeps = plantsSequel((template as unknown as Node).outcomeEffects);
  endings.push(...own.map(e => (templateKeeps ? { ...e, kept: true } : e)));
}

const promising = endings.filter(e => e.hooks.length > 0);
const unkept = promising.filter(e => !e.kept);
const withReactions = endings.filter(e => e.reactions > 0);
const reactionTotal = withReactions.reduce((n, e) => n + e.reactions, 0);
const reactionPlanting = withReactions.reduce((n, e) => n + e.reactionsPlanting, 0);

console.log(`\npromise census: ${seen.size} templates, ${endings.length} endings`);
console.log(`endings that show a held-open row: ${promising.length} · plant a sequel ${promising.length - unkept.length} · plant nothing ${unkept.length}`);
console.log(`follow-up choices offered: ${reactionTotal} · plant a sequel ${reactionPlanting} · plant nothing ${reactionTotal - reactionPlanting}`);

const byTemplate = new Map<string, string[]>();
for (const e of unkept) byTemplate.set(e.templateId, [...(byTemplate.get(e.templateId) ?? []), ...e.hooks]);
const rows = [...byTemplate.entries()].sort((a, b) => b[1].length - a[1].length);
const all = process.argv.includes('--all');
console.log(`\ntemplates with a held-open row that plants nothing: ${rows.length}`);
for (const [id, hooks] of all ? rows : rows.slice(0, WORST_LISTED)) {
  console.log(`  ${String(hooks.length).padStart(2)}  ${id}  ${hooks.slice(0, 3).join(' | ')}`);
}
