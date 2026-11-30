/**
 * THR-1085 — an action card never speaks engine or backlog to the player.
 *
 * `UnifiedActionTemplate`'s prose fields render on the action card and in the
 * Codex, so they are read by a player, not by us. Two kinds of word leak into
 * them and both were found in shipped content:
 *
 *   • an engine identifier — a graph edge type, actor type id, effect kind, or
 *     any bare `snake_case` token. `divine.relay.compose_a_clue` told the player
 *     the agent "gains a knows_clue_of edge": the graph shape, not the knowledge.
 *   • development status — a version marker, a deferral, a follow-up note.
 *     `loc.awaken_spirit` narrated its own backlog ("v1 …; spawning the embodied
 *     place_spirit actor is filed as a follow-up"), handing a player a release note.
 *
 * The ticket asked for a predicate sweep rather than its own two-item list, and
 * this is that predicate. Per Law 14 the fix is always in the vocabulary, never a
 * renderer-side scrub — the surface prints what the template holds (THR-1051's
 * ruling, reaffirmed by THR-1085).
 *
 * `technicalEffect` is deliberately NOT swept. It is the design-reference field
 * that `public/action-catalog.html` renders for us, and naming constants and
 * graph-ops is its whole job; THR-1085's predicate names the player-facing
 * fields only. Sweeping it would report ~15 entries doing exactly what they
 * should and train the next reader to silence the gate.
 */

import { describe, it, expect } from 'vitest';
import {
  ENRICHMENT_SYNTAX,
  collectActionTemplateProse,
} from '../playerProseSources';

// The corpus and the enrichment stripper live in `playerProseSources.ts` (THR-2272),
// shared with the word-pair leak check so the two sweeps read one corpus. Enrichment
// syntax (`{name}`, `{cast:patron}`, `{?has_faction}…{/has_faction}`) carries
// `snake_case` on purpose and is stripped before scanning, never exempted after —
// a leak can sit inside an enriched string next to a legitimate placeholder.

/**
 * A bare `snake_case` token — the shape every engine identifier takes here
 * (`knows_clue_of`, `place_spirit`, `recovered_doctrine`). Once the placeholder
 * spans are stripped, prose has no reason to contain one: an underscore never
 * appears in an English sentence we author.
 */
const ENGINE_IDENTIFIER = /\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g;

/**
 * Development-status language: a statement about *our* progress, not the world's.
 *
 * Deliberately narrow, and the narrowness is load-bearing. The world's own prose
 * says "not yet", "for now", and "what is owed is deferred — not forgiven", all
 * of which are good sentences about the world; a flat lexicon flagged the last of
 * those and would have taught the next reader to silence this gate. Only phrasings
 * that can *only* be about the backlog are members.
 */
const DEV_STATUS = [
  /\bv[0-9]+\b/i,
  /\bnot yet wired\b/i,
  /\bnot yet implemented\b/i,
  /\bTODO\b/,
  /\bas a follow-up\b/i,
  /\bplaceholder\b/i,
  /\bunimplemented\b/i,
];

describe('THR-1085 — action-template prose speaks the world, not the engine', () => {
  const prose = collectActionTemplateProse();

  it('sweeps a non-empty corpus (guards against a vacuous pass)', () => {
    // A predicate that finds nothing because it collected nothing is the failure
    // mode this whole file exists to avoid.
    expect(prose.length).toBeGreaterThan(400);
    expect(new Set(prose.map((entry) => entry.path.split(' · ')[0])).size).toBeGreaterThan(100);
  });

  it('names no engine identifier', () => {
    const offenders = prose.flatMap((entry) => {
      const hits = entry.text.replace(ENRICHMENT_SYNTAX, ' ').match(ENGINE_IDENTIFIER) ?? [];
      return hits.map((hit) => `${entry.path} · "${hit}"`);
    });

    expect(offenders).toEqual([]);
  });

  it('still sees an identifier that sits beside a legitimate placeholder', () => {
    // Falsifies the strip: if ENRICHMENT_SYNTAX ever widened to swallow whole
    // strings, both assertions above would pass vacuously on any content at all.
    const planted = '{name} gains a knows_clue_of edge in {location}.';
    expect(planted.replace(ENRICHMENT_SYNTAX, ' ').match(ENGINE_IDENTIFIER)).toEqual([
      'knows_clue_of',
    ]);
  });

  it('narrates no development status', () => {
    const offenders = prose
      .filter((entry) => DEV_STATUS.some((pattern) => pattern.test(entry.text)))
      .map((entry) => entry.path);

    expect(offenders).toEqual([]);
  });
});
