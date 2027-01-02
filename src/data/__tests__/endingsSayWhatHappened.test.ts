/**
 * An ending says what happened. Agent round 17: a won trial ended on "is either a
 * recruit of the Civic Guard or not".
 */
import { describe, expect, it } from 'vitest';
import { LOCATION_BRANCHING_ENCOUNTER_TEMPLATES, UNIFIED_ACTION_TEMPLATES } from '../unified-action-templates';
import { resolveAftermathVariant, type UnifiedActionOutcome } from '../../types/unifiedAction';

/** Phrases that leave the result open. */
const REFUSES_TO_SAY = /\bor (?:it |he |she |they |\{they\} |\{name\} )?(?:is|was|did|does|do|are|were) not\b|\bor not\b(?! )|\bor not [—-]|\bor (?:it |he |she |they )?(?:isn't|wasn't|didn't|doesn't)|one way or (?:the other|another)|n't\)|\(or [a-z]+\)|\bor deferral\b|determined which/i;
/** Endings where "whether or not" is about something other than the result. */
const ALREADY_READ: ReadonlySet<string> = new Set(['encounter.ward_the_camp', 'encounter.shrine_offering', 'encounter.scout_the_perimeter']);
const OUTCOMES: readonly UnifiedActionOutcome[] = ['success', 'critical_success', 'success_at_cost', 'contested_won', 'failure', 'critical_failure', 'contested_lost'];

const templates = [...UNIFIED_ACTION_TEMPLATES, ...LOCATION_BRANCHING_ENCOUNTER_TEMPLATES].filter(t => t.aftermathConfig?.fallback);

function endings() {
  return templates.flatMap(t => {
    const config = t.aftermathConfig!;
    return [undefined, ...Object.keys(config.variants ?? {})].flatMap(choiceId => OUTCOMES.map(outcome => ({
      id: t.id, outcome, config,
      ending: resolveAftermathVariant(config, choiceId ? [{ stepIndex: config.branchOnStep, choiceId } as never] : undefined, outcome),
    })));
  });
}

describe('endings say what happened', () => {
  it('catches the sentence the player met', () => {
    expect('{name} is either a recruit of the Civic Guard or not — the guard will know').toMatch(REFUSES_TO_SAY);
    expect('The contract is signed — or it is not, in the way that counts').toMatch(REFUSES_TO_SAY);
  });

  it('no won or lost ending leaves its own result open', () => {
    const open = new Set<string>();
    for (const { id, outcome, ending } of endings()) {
      if (ALREADY_READ.has(id)) continue;
      const lines = [ending.overview, ending.reactionPrompt ?? '', ...ending.changes.flatMap(c => [c.title, c.detail])];
      for (const line of lines) if (REFUSES_TO_SAY.test(line)) open.add(`${id} (${outcome}): ${line}`);
    }
    expect([...open]).toEqual([]);
  });

  it('a row or answer written for one side never takes the last answer from the other', () => {
    const bare = endings().filter(({ config, ending }) =>
      config.fallback.reactions?.some(r => r.endsIn) && ending.overview && !ending.reactions?.length);
    expect(bare.map(b => `${b.id} (${b.outcome})`)).toEqual([]);
  });

  it('a won trial says so, and a lost promotion is not congratulated', () => {
    const read = (id: string, outcome: UnifiedActionOutcome) => resolveAftermathVariant(templates.find(t => t.id === id)!.aftermathConfig!, undefined, outcome);
    expect(read('cg.join', 'success').overview).toContain('is a recruit of the Civic Guard');
    expect(read('rb.promotion', 'success').reactions!.map(r => r.id)).toEqual(['promotion_advanced']);
    expect(read('rb.promotion', 'failure').reactions!.map(r => r.id)).toEqual(['promotion_gap']);
  });
});
