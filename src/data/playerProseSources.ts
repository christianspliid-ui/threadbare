/**
 * Player-facing string sources that vocabulary checks sweep, and the shared predicate
 * pieces they use (THR-1085, extended by THR-2272).
 *
 * Extracted from `__tests__/action-template-player-vocabulary.test.ts` so the THR-1085
 * engine-identifier sweep and the THR-2272 word-pair leak check read one corpus and
 * one placeholder stripper, rather than two copies that drift. Nothing here runs at
 * game time.
 */
import { UNIFIED_ACTION_TEMPLATES } from './unified-action-templates';
import * as UI_CONTENT from './ui-content';

/** One player-facing string, tagged with where it came from. */
export interface PlayerProseEntry {
  /** The covered source (`action-templates`, `ui-content`). */
  readonly source: string;
  /** Where in the source: a template id plus field, or an export path. */
  readonly path: string;
  readonly text: string;
}

/**
 * Enrichment placeholder and conditional-block syntax — `{name}`, `{cast:patron}`,
 * `{?has_faction}…{/has_faction}`. The player never sees a character of them:
 * `enrichProse()` resolves the whole span before the string reaches a surface
 * (systemic wiring guide, Capability 1). Strip before scanning, never exempt after —
 * a leak can sit inside an enriched string beside a legitimate placeholder
 * (impediment #556).
 */
export const ENRICHMENT_SYNTAX = /\{[^{}]*\}/g;

/** Replace every placeholder span with a space. */
export function stripEnrichment(text: string): string {
  return text.replace(ENRICHMENT_SYNTAX, ' ');
}

/** Prose keys a player reads, by the object that holds them. */
const TEMPLATE_PROSE_KEYS = ['description', 'name', 'spellName'] as const;
const NARRATIVE_PROSE_KEYS = ['success', 'failure', 'initiation'] as const;
const CONTROL_PROSE_KEYS = ['established', 'active', 'lapsed', 'destroyed', 'usurped'] as const;

/**
 * Every player-facing string in the action catalog. `technicalEffect` is deliberately
 * not collected: it is the design-reference field, and naming constants is its job.
 */
export function collectActionTemplateProse(): PlayerProseEntry[] {
  const entries: PlayerProseEntry[] = [];
  const push = (id: string, field: string, value: unknown) => {
    if (typeof value === 'string') entries.push({ source: 'action-templates', path: `${id} · ${field}`, text: value });
  };

  for (const template of UNIFIED_ACTION_TEMPLATES) {
    const id = template.id;
    // Read by key rather than by field, so a prose field added later is picked up
    // by adding its name to the lists above and nothing else.
    const fields = template as unknown as Record<string, unknown>;

    for (const key of TEMPLATE_PROSE_KEYS) push(id, key, fields[key]);

    const narrative = fields.narrativeTemplates;
    if (narrative && typeof narrative === 'object') {
      for (const key of NARRATIVE_PROSE_KEYS) {
        push(id, `narrativeTemplates.${key}`, (narrative as Record<string, unknown>)[key]);
      }
    }

    const control = fields.controlSpec;
    const controlNarrative =
      control && typeof control === 'object'
        ? (control as Record<string, unknown>).narrativeTemplates
        : undefined;
    if (controlNarrative && typeof controlNarrative === 'object') {
      for (const key of CONTROL_PROSE_KEYS) {
        push(id, `controlSpec.narrativeTemplates.${key}`, (controlNarrative as Record<string, unknown>)[key]);
      }
    }
  }

  return entries;
}

/**
 * Every string held by an export of `ui-content.ts` — constants, and strings nested
 * in exported records and arrays. Functions are skipped: their output is composed
 * from these constants and runtime names.
 */
export function collectUiContentProse(): PlayerProseEntry[] {
  const entries: PlayerProseEntry[] = [];
  const walk = (path: string, value: unknown, depth: number) => {
    if (typeof value === 'string') {
      entries.push({ source: 'ui-content', path, text: value });
    } else if (Array.isArray(value) && depth < 6) {
      value.forEach((item, index) => walk(`${path}[${index}]`, item, depth + 1));
    } else if (value && typeof value === 'object' && depth < 6) {
      for (const [key, item] of Object.entries(value)) walk(`${path}.${key}`, item, depth + 1);
    }
  };
  for (const [name, value] of Object.entries(UI_CONTENT)) walk(name, value, 0);
  return entries;
}

/** Every covered player-facing source, in a stable order. */
export function collectCoveredPlayerProse(): PlayerProseEntry[] {
  return [...collectActionTemplateProse(), ...collectUiContentProse()];
}
