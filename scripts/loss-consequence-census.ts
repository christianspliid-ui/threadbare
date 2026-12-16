/**
 * Loss consequence census — what a lost encounter leaves behind.
 *
 * Christian, 2026-12-06: "Losses should be interesting and consequential in moving
 * the story forward. just failing with no consequence is boring."
 *
 * A static read of every encounter template that authors an ending. For each path
 * through it (each choice variant and the fallback) and the plain loss outcome, it
 * sorts the ending into one of:
 *
 *   own      the loss has its own authored ending with at least one change
 *   neutral  no loss ending is authored, and the one ending is written to hold either
 *            way ("the deal is done or it isn't"): it hands out no gain
 *   borrowed no loss ending is authored, and the one ending hands out a gain: it is
 *            the win's ending. The game no longer shows it on a loss, so a loss here
 *            falls back to the engine's own result line and derived rows
 *   empty    the loss ending leaves no change at all
 *
 * A fight's result variants are judged at their own result's outcome, and a won result
 * is not a loss path (2026-12-16: the census had counted the four fights' won results
 * as empty losses).
 *
 * It also counts loss endings that open no thread forward (no `future_hook` or
 * `shell_state` change), because a loss that only subtracts does not move a story on.
 *
 * Usage:
 *   npm run census:losses            # totals and the worst templates
 *   npm run census:losses -- --all   # every path
 */

import { UNIFIED_ACTION_TEMPLATES, LOCATION_BRANCHING_ENCOUNTER_TEMPLATES } from '../src/data/unified-action-templates';
import { applyAftermathOutcomeBand, isWinShapedVariant, LOSS_OUTCOMES } from '../src/types/unifiedAction';
import { FIGHT_RESULT_ACTION_OUTCOME, FIGHT_RESULT_CHOICE_PREFIX } from '../src/data/fight-constants';
import type { FightResult } from '../src/types/fight';
import type { AftermathVariant, UnifiedActionTemplate, UnifiedActionOutcome } from '../src/types/unifiedAction';

/** The outcome a plain lost encounter carries. */
const LOSS_OUTCOME: UnifiedActionOutcome = 'failure';
/** Change kinds that open something for a later scene. */
const FORWARD_KINDS: ReadonlySet<string> = new Set(['future_hook', 'shell_state']);
/** How many of the worst templates the short report lists. */
const WORST_LISTED = 25;

type Verdict = 'own' | 'neutral' | 'borrowed' | 'empty';

interface PathRow {
  readonly templateId: string;
  readonly path: string;
  readonly verdict: Verdict;
  readonly changes: number;
  readonly opensThread: boolean;
}

/**
 * The outcome a path is lost at. A fight's result variant (`fight:<result>`) is reached
 * only at its result's own outcome (`FIGHT_RESULT_ACTION_OUTCOME`): a won result is no
 * loss path at all (null), and a routed or struck-down fighter loses at `critical_failure`.
 */
function lossOutcomeOf(path: string): UnifiedActionOutcome | null {
  if (!path.startsWith(FIGHT_RESULT_CHOICE_PREFIX)) return LOSS_OUTCOME;
  const outcome = FIGHT_RESULT_ACTION_OUTCOME[path.slice(FIGHT_RESULT_CHOICE_PREFIX.length) as FightResult];
  if (!outcome) return LOSS_OUTCOME;
  return LOSS_OUTCOMES.has(outcome) ? outcome : null;
}

function judge(template: UnifiedActionTemplate, path: string, variant: AftermathVariant, lossOutcome: UnifiedActionOutcome): PathRow {
  const band = variant.byOutcome?.[lossOutcome];
  const resolved = applyAftermathOutcomeBand(variant, lossOutcome);
  const effects = (variant.outcomeEffects ?? template.outcomeEffects)?.[lossOutcome] ?? [];
  const changes = resolved.changes.length + effects.length;
  const opensThread = resolved.changes.some(c => FORWARD_KINDS.has(c.kind));
  const verdict: Verdict = changes === 0 ? 'empty'
    : band?.changes || effects.length > 0 ? 'own'
    : isWinShapedVariant(variant) ? 'borrowed' : 'neutral';
  return { templateId: template.id, path, verdict, changes, opensThread };
}

const seen = new Set<string>();
const templates = [...UNIFIED_ACTION_TEMPLATES, ...LOCATION_BRANCHING_ENCOUNTER_TEMPLATES].filter(t => {
  if (seen.has(t.id)) return false;
  seen.add(t.id);
  return true;
});
const withEnding = templates.filter(t => t.aftermathConfig);

const rows: PathRow[] = [];
for (const template of withEnding) {
  const config = template.aftermathConfig!;
  for (const [choiceId, variant] of Object.entries(config.variants ?? {})) {
    const lossOutcome = lossOutcomeOf(choiceId);
    if (variant && lossOutcome) rows.push(judge(template, choiceId, variant, lossOutcome));
  }
  if (config.fallback) rows.push(judge(template, 'fallback', config.fallback, LOSS_OUTCOME));
}

const count = (v: Verdict) => rows.filter(r => r.verdict === v).length;
const pct = (n: number) => (rows.length ? `${Math.round((n / rows.length) * 100)}%` : '0%');
const noThread = rows.filter(r => !r.opensThread).length;

console.log(`Loss consequence census: ${withEnding.length} encounters with an authored ending (of ${templates.length} templates), ${rows.length} paths.`);
console.log(`  own loss ending:       ${count('own')} (${pct(count('own'))})`);
console.log(`  written to hold either way: ${count('neutral')} (${pct(count('neutral'))})`);
console.log(`  borrowed from the win: ${count('borrowed')} (${pct(count('borrowed'))})`);
console.log(`  empty:                 ${count('empty')} (${pct(count('empty'))})`);
console.log(`  loss opens no thread forward: ${noThread} (${pct(noThread)})`);

const byTemplate = new Map<string, PathRow[]>();
for (const row of rows) byTemplate.set(row.templateId, [...(byTemplate.get(row.templateId) ?? []), row]);
const fullyOwn = [...byTemplate.values()].filter(paths => paths.every(p => p.verdict === 'own')).length;
console.log(`  encounters where every path has its own loss ending: ${fullyOwn} of ${byTemplate.size}`);

if (process.argv.includes('--all')) {
  for (const row of rows) console.log(`${row.verdict.padEnd(9)} ${String(row.changes).padStart(2)} ${row.opensThread ? 'thread' : '      '} ${row.templateId} · ${row.path}`);
} else {
  const worst = [...byTemplate.entries()]
    .map(([id, paths]) => ({ id, bad: paths.filter(p => p.verdict === 'borrowed' || p.verdict === 'empty').length, total: paths.length }))
    .filter(t => t.bad > 0)
    .sort((a, b) => b.bad / b.total - a.bad / a.total || b.total - a.total)
    .slice(0, WORST_LISTED);
  console.log(`\nWorst ${worst.length} (paths whose loss is borrowed or empty / paths):`);
  for (const t of worst) console.log(`  ${t.bad}/${t.total}  ${t.id}`);
}
