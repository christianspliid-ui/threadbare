/**
 * THR-1964 — the aftermath opens with what decided it: the cause line, the one
 * price word, and the price row.
 */
import { describe, expect, it } from 'vitest';
import {
  CAUSE_GOD_TURNED,
  CAUSE_GOD_COST,
  CAUSE_GOD_HELD,
  CAUSE_GOD_ELSEWHERE,
  CAUSE_STEP_VERBS,
  OUTCOME_PHRASES,
  OUTCOME_SENTENCE_SHAPES,
  PRICE_ROW_TITLE,
  PRICE_WORDS,
  buildAftermathCauseLine,
  causeBandAgrees,
  containsNumeral,
  decidingStepIndex,
  outcomeSentence,
  priceRowFor,
  type CauseLineStep,
} from '../aftermathWords';
import { buildEncounterAftermathOverview, causeLineSteps } from '../unifiedActionResolution';
import type { UnifiedActionOutcome, UnifiedActionTemplate } from '../../types/unifiedAction';

const ALL_OUTCOMES: readonly UnifiedActionOutcome[] = [
  'critical_success', 'success', 'success_at_cost', 'contested_won', 'contested_lost', 'failure', 'critical_failure',
];

const LOST: ReadonlySet<UnifiedActionOutcome> = new Set(['failure', 'critical_failure', 'contested_lost']);

function line(outcome: UnifiedActionOutcome, steps: readonly CauseLineStep[]): string {
  return buildAftermathCauseLine({ actorName: 'Kael', templateName: 'Bridge Toll', outcome, steps });
}

describe('THR-1964 — one price word', () => {
  it('the phrase table and the ending sentence share the price word', () => {
    expect(OUTCOME_PHRASES.success_at_cost).toContain(PRICE_WORDS);
    expect(outcomeSentence('Kael', 'Bridge Toll', 'success_at_cost')).toBe('Kael won Bridge Toll, at a price.');
  });

  it('no outcome says "great cost", a raw band or a numeral', () => {
    for (const outcome of ALL_OUTCOMES) {
      const sentence = outcomeSentence('Kael', 'Bridge Toll', outcome);
      expect(sentence).not.toMatch(/great cost/);
      expect(sentence).not.toMatch(/_/);
      expect(containsNumeral(sentence)).toBe(false);
    }
  });

  it('every outcome has a sentence shape', () => {
    for (const outcome of ALL_OUTCOMES) expect(OUTCOME_SENTENCE_SHAPES[outcome]).toBeDefined();
  });
});

describe('THR-1964 — the deciding step', () => {
  const steps: CauseLineStep[] = [
    { band: 'near_miss', reach: 'gold', godTouched: false },
    { band: 'success', reach: 'iron', godTouched: false },
    { band: 'near_miss', reach: 'heart', godTouched: true },
  ];

  it('a costly or lost ending reads the last worst step', () => {
    expect(decidingStepIndex('success_at_cost', steps)).toBe(2);
    expect(decidingStepIndex('failure', steps)).toBe(2);
  });

  it('a won ending reads the last best step', () => {
    expect(decidingStepIndex('success', steps)).toBe(1);
    expect(decidingStepIndex('critical_success', steps)).toBe(1);
  });

  it('no steps → no deciding step', () => {
    expect(decidingStepIndex('success', [])).toBe(-1);
  });
});

describe('THR-1964 — the cause line, every band × god-touched / alone × one-step / many-step', () => {
  const bands = Object.keys(CAUSE_STEP_VERBS) as (keyof typeof CAUSE_STEP_VERBS)[];

  for (const outcome of ALL_OUTCOMES) {
    for (const godTouched of [true, false]) {
      for (const shape of ['one-step', 'many-step'] as const) {
        it(`${outcome} · ${godTouched ? 'god-touched' : 'alone'} · ${shape}`, () => {
          for (const band of bands) {
            const decider: CauseLineStep = { band, reach: 'gold', godTouched };
            const steps = shape === 'one-step'
              ? [decider]
              : [{ band, reach: 'iron', godTouched: !godTouched }, decider];
            const text = line(outcome, steps);
            const lead = outcomeSentence('Kael', 'Bridge Toll', outcome);
            expect(text.startsWith(lead)).toBe(true);
            expect(text).not.toMatch(/[{}_]/);
            expect(containsNumeral(text)).toBe(false);
            // A band that contradicts the ending is never named as its cause.
            if (!causeBandAgrees(outcome, band)) {
              expect(text).toBe(lead);
              continue;
            }
            // THR-2218 — on a won ending a band tie goes to the step the hand was
            // on, so in the many-step shape the touched Iron step decides.
            const won = !LOST.has(outcome);
            const tieToHand = !godTouched && shape === 'many-step' && won;
            const handOnDecider = godTouched || tieToHand;
            expect(text).toContain(`The work on ${tieToHand ? 'Iron' : 'Gold'} ${CAUSE_STEP_VERBS[band]}`);
            // THR-2218 — a won ending never says the cards were on another step.
            if (won) expect(text).not.toContain(CAUSE_GOD_ELSEWHERE);
            // THR-2139 — in the many-step shape the other step carries the hand, so an
            // untouched decider of a lost ending reads "elsewhere", never "alone".
            if (!handOnDecider && shape === 'many-step') expect(text).toContain(`${CAUSE_GOD_ELSEWHERE}.`);
            else if (!handOnDecider) expect(text).toContain('Kael faced it alone.');
            // THR-2180 — both steps share the band here, so a failed decider is never the
            // only failed step and the "one step went wrong" scoping does not apply.
            else if (LOST.has(outcome) || band === 'failure' || band === 'critical_failure') {
              expect(text).toContain('your cards could not save it.');
            }
            else expect(text).toContain('your cards were behind it.');
            expect(text).not.toMatch(/[{}_]/);
            expect(containsNumeral(text)).toBe(false);
          }
        });
      }
    }
  }

  it('reads the ticket example', () => {
    expect(line('success_at_cost', [
      { band: 'success', reach: 'iron', godTouched: false },
      { band: 'near_miss', reach: 'gold', godTouched: true },
    ])).toBe('Kael won Bridge Toll, at a price. The work on Gold nearly broke, and your cards were behind it.');
    expect(line('failure', [{ band: 'failure', reach: 'iron', godTouched: false }]))
      .toBe('Kael lost Bridge Toll. The work on Iron failed, and Kael faced it alone.');
  });

  it('a step with its own title is named by it', () => {
    expect(line('success', [{ band: 'success', reach: 'iron', title: 'First exchange', godTouched: false }]))
      .toBe('Kael won Bridge Toll. First exchange on Iron went well, and Kael faced it alone.');
  });

  it('a deciding step that contradicts the ending is not named', () => {
    expect(line('success_at_cost', [{ band: 'success', reach: 'heart', godTouched: false }]))
      .toBe('Kael won Bridge Toll, at a price.');
    expect(line('failure', [{ band: 'success_at_cost', reach: 'iron', godTouched: false }]))
      .toBe('Kael lost Bridge Toll.');
  });

  it('fail-soft: no steps, or no title and no reach, gives the outcome sentence alone', () => {
    expect(line('success_at_cost', [])).toBe('Kael won Bridge Toll, at a price.');
    expect(line('success_at_cost', [{ band: 'near_miss', godTouched: true }])).toBe('Kael won Bridge Toll, at a price.');
  });
});

describe('THR-1964 — the price row', () => {
  const base = { actorId: 'agent_kael', actorName: 'Kael', drewComplication: false, paidAtCostStep: true } as const;

  it('is absent when no step landed at a cost — nothing was charged', () => {
    expect(priceRowFor({ ...base, outcome: 'success_at_cost', changes: [], paidAtCostStep: false })).toBeNull();
  });

  it('is absent when a mixed row already draws as a cost', () => {
    expect(priceRowFor({ ...base, outcome: 'success_at_cost', changes: [{ polarity: 'mixed' }] })).toBeNull();
  });

  it('is present on success_at_cost with no loss row and no complication', () => {
    const row = priceRowFor({ ...base, outcome: 'success_at_cost', changes: [{ polarity: 'gain' }] });
    expect(row?.title).toBe(PRICE_ROW_TITLE);
    expect(row?.polarity).toBe('loss');
    expect(row?.detail).toBe('It took something out of Kael, so Kael grew less than a clean win would have taught.');
    expect(containsNumeral(row!.detail)).toBe(false);
  });

  it('is absent when a loss row already names the price', () => {
    expect(priceRowFor({ ...base, outcome: 'success_at_cost', changes: [{ polarity: 'loss' }] })).toBeNull();
  });

  // Round 4 agent players: a "Won, at a price" ending showed only good rows. A complication
  // is told in the step's prose, never as an ending row, so it cannot stand in for the price.
  it('is present when a complication drew, because the ending rows would otherwise show no price', () => {
    const row = priceRowFor({ ...base, outcome: 'success_at_cost', changes: [{ polarity: 'gain' }], drewComplication: true });
    expect(row?.title).toBe(PRICE_ROW_TITLE);
  });

  it('is absent on every other outcome', () => {
    for (const outcome of ALL_OUTCOMES.filter(o => o !== 'success_at_cost')) {
      expect(priceRowFor({ ...base, outcome, changes: [] })).toBeNull();
    }
  });
});

describe('THR-1964 — the overview leads with the cause line', () => {
  it('the cause line replaces the bare outcome sentence and the line ends there', () => {
    const cause = 'Kael won Bridge Toll, at a price. The work on Gold nearly broke, and your cards were behind it.';
    const overview = buildEncounterAftermathOverview(
      'Kael', 'Bridge Toll', 'success_at_cost',
      [{ id: 'g', kind: 'growth', title: 'Growth', detail: 'x', polarity: 'gain' }],
      true, cause,
    );
    expect(overview).toBe(cause);
  });

  it('without a cause line the first sentence is the outcome sentence', () => {
    const overview = buildEncounterAftermathOverview('Kael', 'Bridge Toll', 'success_at_cost', [], false);
    expect(overview.startsWith('Kael won Bridge Toll, at a price.')).toBe(true);
  });
});

describe('THR-1964 — causeLineSteps reads the action', () => {
  const template = {
    steps: [
      { reach: 'gold', duration: { min: 1, max: 1 }, difficulty: 0.5 },
      { reach: 'iron', duration: { min: 1, max: 1 }, difficulty: 0.5 },
    ],
  } as unknown as UnifiedActionTemplate;

  it('names each step by its Reach and marks the steps a hand was on', () => {
    const steps = causeLineSteps({
      stepOutcomes: ['success', 'near_miss'],
      choiceHistory: [{
        stepIndex: 1, stepId: 's1', choiceId: 'c', choiceText: 'c',
        interventionType: 'whisper', essenceSpent: 1, probabilityBoost: 0, tick: 1,
      }],
    }, template);
    expect(steps.map(s => s.reach)).toEqual(['gold', 'iron']);
    expect(steps.map(s => s.godTouched)).toEqual([false, true]);
  });

  it('a live hand counts on the last resolved step', () => {
    const steps = causeLineSteps({ stepOutcomes: ['success', 'success'], activeNudges: ['n1'] }, template);
    expect(steps.map(s => s.godTouched)).toEqual([false, true]);
  });
});

describe('the cause line says when the cards decided the step', () => {
  it('names a held step the cards turned', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Kael', templateName: 'Bridge Toll', outcome: 'success',
      steps: [{ band: 'success', reach: 'gold', godTouched: true, cardSwing: 'turned' }],
    });
    expect(line).toContain(CAUSE_GOD_TURNED);
  });
  it('names a failed step the cards cost', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Kael', templateName: 'Bridge Toll', outcome: 'failure',
      steps: [{ band: 'failure', reach: 'gold', godTouched: true, cardSwing: 'cost' }],
    });
    expect(line).toContain(CAUSE_GOD_COST);
  });
  it('claims nothing when the cards changed nothing', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Kael', templateName: 'Bridge Toll', outcome: 'success',
      steps: [{ band: 'success', reach: 'gold', godTouched: true }],
    });
    expect(line).toContain(CAUSE_GOD_HELD);
    expect(line).not.toContain(CAUSE_GOD_TURNED);
  });
});

describe('the cause line says what the cards did to a choice the mortal made', () => {
  it('names the sway once, and does not also count the step as one the cards were behind', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Vara', templateName: 'The Star Pilgrim', outcome: 'failure',
      steps: [
        { band: 'success', reach: 'star', godTouched: true, cardSway: 'tipped' },
        { band: 'failure', reach: 'star', godTouched: false },
      ],
    });
    expect(line).toBe('Vara lost The Star Pilgrim. The work on Star failed, and Vara faced it alone. Vara was undecided at the choice, and your cards tipped it.');
  });
  it('a won story with the cards on the choice never says the mortal faced it alone (2026-12-28)', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Ondra', templateName: 'Tell Me First', outcome: 'success',
      steps: [{ band: 'success', reach: 'heart', godTouched: true, cardSway: 'swayed' }],
    });
    expect(line).not.toContain('faced it alone');
    expect(line).toContain('Your cards swayed');
  });
  it('says so when the cards did not move the choice', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Vara', templateName: 'The Star Pilgrim', outcome: 'success',
      steps: [{ band: 'success', reach: 'star', godTouched: true, cardSway: 'unmoved' }],
    });
    expect(line).toContain('your cards did not move the choice');
    expect(line).not.toContain('behind it');
  });
  it('does not say the cards did not move a choice in a story whose roll they turned (2026-12-26)', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Vara', templateName: 'The Star Pilgrim', outcome: 'success',
      steps: [
        { band: 'success', reach: 'star', godTouched: true, cardSway: 'unmoved' },
        { band: 'success', reach: 'heart', godTouched: true, cardSwing: 'turned' },
      ],
    });
    expect(line).toContain('your cards turned it');
    expect(line).not.toContain('did not move the choice');
  });
  it('a lost ending says where the cards were when they were not on the step that lost it (2026-12-26)', () => {
    const line = buildAftermathCauseLine({
      actorName: 'Thorne', templateName: 'Forge New Tools', outcome: 'failure',
      steps: [
        { band: 'success', reach: 'stone', title: 'The fire', godTouched: true },
        { band: 'failure', reach: 'stone', title: 'The hammer', godTouched: false },
      ],
    });
    expect(line).toBe('Thorne lost Forge New Tools. The hammer on Stone failed, and your cards were on another step.');
  });
});
