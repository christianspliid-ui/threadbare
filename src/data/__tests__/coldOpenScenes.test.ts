import { describe, it, expect } from 'vitest';
import { CANDIDATE_VIGNETTES } from '../candidate-vignettes';
import { COLD_OPEN_SCENES } from '../cold-open-scenes';
import { NUDGE_WORD_BUDGETS, FACTOR_LINES_MIN, FACTOR_LINES_MAX } from '../content-eval/nudgeAuthoringConstants';
import { coldOpenHand, coldOpenSceneFor } from '../../engine/coldOpen';

const words = (s: string) => s.trim().split(/\s+/).length;
/** The purpose line sits on the scene's title row. */
const PURPOSE_LINE_MAX_WORDS = 5;
const SLOT = /\{[^}]*\}/g;
const ALLOWED_SLOTS = new Set(['{agent.name}', '{agent.location}']);

describe('the opening scene written for each mortal', () => {
  it('every mortal the front door can show has one', () => {
    for (const v of CANDIDATE_VIGNETTES) {
      expect(COLD_OPEN_SCENES.get(v.id), v.id).toBeDefined();
      expect(coldOpenSceneFor(v.id)?.test, v.id).toBeDefined();
    }
    expect(COLD_OPEN_SCENES.size).toBe(CANDIDATE_VIGNETTES.length);
  });

  it('ids are unique', () => {
    const ids = [...COLD_OPEN_SCENES.values()].map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps its three cards in the cold open: one each way and one that steadies', () => {
    for (const t of COLD_OPEN_SCENES.values()) {
      const nudges = t.test!.nudges;
      expect(coldOpenHand(nudges).map(n => n.id), t.id).toEqual(nudges.map(n => n.id));
      expect(nudges.map(n => n.poleLean ?? 'none'), t.id).toEqual(['a', 'b', 'none']);
      expect(nudges.every(n => n.sphere), t.id).toBe(true);
    }
  });

  it('stays inside the word budgets', () => {
    for (const t of COLD_OPEN_SCENES.values()) {
      const test = t.test!;
      expect(words(test.purposeLine), `${t.id} purpose`).toBeLessThanOrEqual(PURPOSE_LINE_MAX_WORDS);
      expect(test.factorLines.length).toBeGreaterThanOrEqual(FACTOR_LINES_MIN);
      expect(test.factorLines.length).toBeLessThanOrEqual(FACTOR_LINES_MAX);
      for (const f of test.factorLines) expect(words(f.text), `${t.id}: ${f.text}`).toBeLessThanOrEqual(NUDGE_WORD_BUDGETS.factorLine);
      for (const n of test.nudges) {
        expect(words(n.name), `${t.id}: ${n.name}`).toBeLessThanOrEqual(NUDGE_WORD_BUDGETS.name);
        expect(words(n.effectLine ?? ''), `${t.id}: ${n.effectLine}`).toBeLessThanOrEqual(NUDGE_WORD_BUDGETS.effectLine);
      }
      for (const [slot, prose] of Object.entries(test.bandProse)) {
        expect(words(prose), `${t.id} ${slot}`).toBeLessThanOrEqual(NUDGE_WORD_BUDGETS.bandBase);
      }
    }
  });

  it('fills only the name and place slots, and names the mortal in every ending', () => {
    for (const t of COLD_OPEN_SCENES.values()) {
      const texts = [t.setup, t.godVoice, ...Object.values(t.test!.bandProse), ...t.test!.factorLines.map(f => f.text)];
      for (const text of texts) {
        for (const slot of text.match(SLOT) ?? []) expect(ALLOWED_SLOTS.has(slot), `${t.id}: ${slot}`).toBe(true);
      }
      expect(t.setup, t.id).toContain('{agent.name}');
      for (const prose of Object.values(t.test!.bandProse)) expect(prose.startsWith('{agent.name}'), `${t.id}: ${prose.slice(0, 40)}`).toBe(true);
    }
  });

  it('a vignette with no scene keeps the drawn dilemma', () => {
    expect(coldOpenSceneFor('vignette.unknown')).toBeNull();
    expect(coldOpenSceneFor(undefined)).toBeNull();
  });
});
