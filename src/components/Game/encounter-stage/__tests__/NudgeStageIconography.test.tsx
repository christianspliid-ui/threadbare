// @vitest-environment jsdom
/**
 * Test-panel + card iconography — THR-972 (director review 2026-08-02).
 *
 * Five directives, each with a failure mode that a "does it render" test cannot
 * see. The pairing rule from the sibling THR-970 suite applies throughout: where
 * a directive replaced one treatment with another, the test asserts the new
 * treatment **and** the absence of the old one, because a surface that draws both
 * satisfies a presence-only assertion while looking exactly like the bug.
 *
 * The phase is built by the real `buildNudgePhaseModel` rather than hand-shaped,
 * so a regression in the adapter breaks these instead of sliding past them. The
 * motive arm drives all four `MotiveSource` values through the real
 * `classifyMotive` — a fixture that asserted its own hand-written motive would
 * verify fiction (the "fixture invents both sides" trap).
 */

import { SCENE_KEYS_ON_SCREEN } from '../../../../data/nudge-stage-content';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorldGraph } from '../../../../engine/graph';
import type { GameState } from '../../../../types/gameState';
import type { MotiveSource } from '../../../../engine/encounters/motiveClassifier';
import type {
  ActionStep,
  StepNudge,
  UnifiedAction,
  UnifiedActionTemplate,
} from '../../../../types/unifiedAction';
import {
  NUDGE_READING_LEGEND_ENTRIES,
} from '../../../../data/nudge-stage-content';
import { NUDGE_GLYPH_LEGEND, nudgeGlyphLegendForHand } from '../../../../data/nudge-card-display';
import {
  FORECAST_TIER_PIPS,
  generateDifficultyScalesSvg,
  generateForecastDieSvg,
} from '../../../icons';
import { FORECAST_TIER_COLORS } from '../../../shared/CardFace';
import { buildNudgePhaseModel } from '../adapters/buildNudgePhaseModel';
import { NudgePhaseShell } from '../shells/NudgePhaseShell';

// ─── Fixtures ─────────────────────────────────────────────────────

const NUDGES: StepNudge[] = [
  {
    id: 'steady_hand',
    name: 'Steady the hand',
    essenceCost: 1,
    forecastDelta: 0.08,
    effectLine: 'Steadier than she was.',
  },
];

const STEP: ActionStep = {
  reach: 'iron',
  duration: { min: 1, max: 2 },
  difficulty: 0.5,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate: 'The vault door has not moved in a hundred years.',
  // THR-1478 — the step authors an objective so the "objective is gone from the
  // player surface" arm has something to fail on. Without it that assertion
  // passes against an empty model and proves nothing.
  purposeLine: 'force the door',
  nudges: NUDGES,
  factorLines: [{ text: 'The hinges were set by a careful hand.', polarity: 'against' }],
};

const TEMPLATE: UnifiedActionTemplate = {
  id: 'test.nudge_iconography',
  rarityTier: 1,
  intrinsicTier: 'background',
  name: 'The Darkhollow Vault',
  reach: 'iron',
  crudType: 'read',
  scale: 'local',
  steps: [STEP],
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['courage_prudence'],
  narrativeTemplates: {
    initiation: 'The vault door has not moved in a hundred years.',
    success: 'It moves.',
    failure: 'It does not move.',
  },
};

const ACTOR_NAME = 'Sera Vance';
const MISSION_NAME = 'The Debt to Ilvane';

/**
 * `motiveReceipt` shapes that drive `classifyMotive` to each source.
 *
 * `MOTIVE_DOMINANT_SHARE` is 0.5, so a single 0.9-weight contribution of the
 * right kind claims the classification. `divine` is reached through action
 * provenance instead (see {@link buildAction}), which is the classifier's own
 * short-circuit.
 */
function receiptFor(source: MotiveSource): Record<string, unknown> | undefined {
  switch (source) {
    case 'mission':
      return {
        contributions: [
          { kind: 'ambition', weight: 0.9, provenance: { nodeId: 'ambition.debt' } },
        ],
      };
    case 'choice':
      return { contributions: [{ kind: 'personality', weight: 0.9 }] };
    case 'chance':
    case 'divine':
      return undefined;
  }
}

function buildGraph(source: MotiveSource, opts: { missionNode?: boolean } = {}): WorldGraph {
  const graph = new WorldGraph();
  const receipt = receiptFor(source);
  graph.addNode({
    id: 'agent.thief',
    type: 'actor',
    name: ACTOR_NAME,
    properties: {
      actorType: 'individual',
      ...(receipt ? { motiveReceipt: receipt } : {}),
    },
  });
  graph.addNode({ id: 'loc.vault', type: 'location', name: 'Darkhollow Vault', properties: {} });
  // The errand `{mission}` names. Omitted deliberately in the fallback arm.
  if (opts.missionNode !== false) {
    graph.addNode({
      id: 'ambition.debt',
      type: 'ambition',
      name: MISSION_NAME,
      properties: {},
    });
  }
  return graph;
}

function buildAction(source: MotiveSource, actionId = 'ua_iconography'): UnifiedAction {
  return {
    actionId,
    actorId: 'agent.thief',
    templateId: TEMPLATE.id,
    targetId: 'loc.vault',
    scale: 'local',
    // The classifier's divine short-circuit is action provenance, not a receipt.
    source: source === 'divine' ? 'player' : 'agent',
    startTick: 3,
    currentStep: 0,
    stepProgress: 0,
    stepDuration: 2,
    resolved: false,
    stepOutcomes: [],
  };
}

function buildState(force = 3): Partial<GameState> {
  return {
    essencePool: { force } as unknown as GameState['essencePool'],
    unlockedActionIds: [],
  };
}

function buildPhase(
  source: MotiveSource = 'chance',
  opts: { actionId?: string; missionNode?: boolean } = {},
) {
  return buildNudgePhaseModel({
    template: TEMPLATE,
    activeAction: buildAction(source, opts.actionId),
    step: STEP,
    graph: buildGraph(source, { missionNode: opts.missionNode }),
    gameState: buildState() as GameState,
  })!;
}

const ALL_SOURCES: readonly MotiveSource[] = ['chance', 'mission', 'divine', 'choice'];

// ─── 3. Motive line retired into the stakes line (THR-1727) ───────

describe('THR-1727 · the motive intro line is retired', () => {
  it('still classifies every MotiveSource, but builds no intro line', () => {
    const seen = new Set<MotiveSource>();
    for (const source of ALL_SOURCES) {
      const phase = buildPhase(source);
      seen.add(phase.motive!.source);
      // Why the mortal is here is now the stakes line's lead clause, built in the
      // header; the phase model carries the classification and nothing to print.
      expect(phase.motive).not.toHaveProperty('introLine');
    }
    expect(seen, 'fixtures did not exercise all four sources').toEqual(new Set(ALL_SOURCES));
  });

  it('the shell draws no motive line, and neither does the strip it replaced', () => {
    render(<NudgePhaseShell phase={buildPhase('divine')} onCommit={() => {}} />);
    expect(screen.queryByTestId('nudge-motive-intro')).toBeNull();
    expect(screen.queryByTestId('nudge-motive-strip')).toBeNull();
    expect(screen.queryByTestId('nudge-motive-chip')).toBeNull();
  });
});

// ─── 2 & 4. Reach chip and the framed test unit ───────────────────

describe('THR-972 · test panel', () => {
  it('draws the icon-set reach chip and retires the tiered PNG', () => {
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    const chip = screen.getByTestId('nudge-reach-chip');
    expect(chip.getAttribute('data-reach')).toBe('iron');
    // The name survives as the accessible name now that the text label is gone.
    expect(chip.getAttribute('aria-label')).toBe(phase.testPanel.reachLabel);
    // ReachIcon renders inline SVG — the PNG path must be gone from the panel.
    expect(chip.querySelector('svg'), 'reach chip drew no icon-set SVG').toBeTruthy();
    expect(chip.querySelector('img')).toBeNull();
    expect(document.body.innerHTML).not.toContain('/assets/reaches/');
  });

  it('draws no difficulty mark — the forecast already weighs it (THR-1724)', () => {
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    // Christian, 2026-10-04: *"remove the difficulty marker — the forecast
    // already includes difficulty."* Neither the mark nor its word renders; the
    // raw difficulty stays in the model for the designer view and the traces.
    expect(screen.queryByTestId('nudge-test-unit'), 'the difficulty mark survived').toBeNull();
    expect(screen.queryByTestId('nudge-difficulty-word'), 'difficulty word survived').toBeNull();
    expect(phase.testPanel.difficultyWord, 'the model lost its difficulty word').toBeTruthy();

    // The icon itself stays in the shared set (other surfaces may still draw
    // it), and its own contract still holds: four bands, four beams, monotone.
    const beams = (['gentle', 'fair', 'steep', 'severe'] as const)
      .map((b) => generateDifficultyScalesSvg(b, 30));
    expect(new Set(beams).size, 'two bands draw the same beam').toBe(4);
    const angle = (svg: string) => Number(/rotate\((-?[\d.]+)/.exec(svg)![1]);
    const angles = beams.map(angle);
    expect(angles).toEqual([...angles].sort((a, b) => a - b));
    expect(generateDifficultyScalesSvg('nonsense', 30)).toBe(
      generateDifficultyScalesSvg('fair', 30),
    );
  });

  it('draws the forecast as its word in a ladder-coloured pill (THR-1724)', () => {
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    // Christian, 2026-10-04: the forecast word in a coloured pill, on the
    // quest-difficulty ladder. Law 31: the word always shows; the hue repeats it.
    const pill = screen.getByTestId('nudge-forecast-pill');
    expect(screen.queryByTestId('nudge-forecast-die'), 'the die survived beside the pill').toBeNull();
    // Since 2026-12-11 the pill is a chance wedge: the word is spoken and in the hover, not drawn.
    expect(pill.textContent).toBe('');
    expect(pill.getAttribute('data-forecast-word')).toBe(phase.baseForecast.word);
    expect(pill.getAttribute('data-forecast-tier')).toBe(phase.baseForecast.tier);
    expect(pill.getAttribute('aria-label')).toContain(phase.baseForecast.word);
    // The colour is the tier's named token, never a literal (Law 30).
    expect(pill.style.color).toContain(`--forecast-${phase.baseForecast.tier}-rgb`);

    // Five tiers, five tokens: no two rungs share a colour.
    const tiers = ['doomed', 'perilous', 'uncertain', 'favorable', 'fated'] as const;
    const inks = tiers.map((t) => FORECAST_TIER_COLORS[t]);
    expect(new Set(inks).size, 'two tiers share a colour').toBe(5);
    inks.forEach((ink, i) => expect(ink).toContain(`--forecast-${tiers[i]}-rgb`));

    // The die icon keeps its own ordinal contract for any surface still using it.
    const faces = tiers.map((tier) => generateForecastDieSvg(tier, 30));
    expect(new Set(faces).size, 'two tiers share a die face').toBe(5);
    const counts = tiers.map((t) => FORECAST_TIER_PIPS[t]);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });

  it('drops the objective line from the player surface', () => {
    // *"remove the objective (hear them out). it is noise."* The model still
    // carries it — the designer view reads it — so asserting on the rendered
    // surface rather than on the model is the whole test.
    const phase = buildPhase();
    expect(phase.testPanel.purposeLine, 'fixture has no objective to remove').toBeTruthy();

    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);
    expect(
      screen.getByTestId('nudge-test-panel').textContent,
    ).not.toContain(phase.testPanel.purposeLine);
  });

  it('names the three marks at first contact (Law 12)', () => {
    localStorage.removeItem('threadbare.ui.nudgeReadingLegendSeen');
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    // Three glyph-only readings landed on one row; a vocabulary the player has
    // to infer from context is the failure Law 12 names. 2026-12-17 — the words
    // now live in each mark's hover; the key is not drawn.
    if (!SCENE_KEYS_ON_SCREEN) expect(screen.queryByTestId('nudge-reading-legend')).toBeNull();
    else for (const entry of NUDGE_READING_LEGEND_ENTRIES) {
      expect(
        screen.getByTestId(`nudge-reading-legend-${entry.id}`).textContent,
      ).toContain(entry.label);
    }

    // The Balance disposition (THR-1478 item 5): the per-sentence hover is gone
    // and the colour vocabulary it taught lives in the legend instead. The
    // registry entry it used survives as that legend item's tooltip, so this
    // asserts a move, not a deletion.
    expect(NUDGE_READING_LEGEND_ENTRIES.map((e) => e.tooltipId)).toContain('ui.nudge_factors');
  });

  it('resolves the acting agent into the portrait slot', () => {
    const phase = buildPhase();
    render(
      <NudgePhaseShell
        phase={phase}
        agentName={ACTOR_NAME}
        focalActorId="agent.thief"
        portraitUrl="/portraits/maker.png"
        onCommit={() => {}}
      />,
    );

    const portrait = screen.getByTestId('nudge-actor-portrait');
    // Resolved art, not the gradient fallback the director read as an
    // unfilled encounter-image placeholder.
    expect(portrait.getAttribute('data-entity-visual-tier')).toBe('art');
    expect(portrait.querySelector('img')?.getAttribute('src')).toBe('/portraits/maker.png');
    expect(portrait.getAttribute('aria-label')).toBe(ACTOR_NAME);
  });
});

// ─── 5. Card icon vocabularies ────────────────────────────────────

describe('THR-972 · card iconography', () => {
  it('frames the price so it stops sharing a silhouette with the odds row', () => {
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    const card = phase.cards[0];
    const cost = screen.getByTestId(`nudge-card-cost-${card.id}`);
    const odds = screen.getByTestId(`nudge-card-odds-${card.id}`);

    // The distinguishing treatment: price is framed, odds are not. Asserting
    // both sides is what makes this a separation test rather than a presence one.
    expect(cost.getAttribute('data-cost-framed')).toBe('true');
    expect(odds.getAttribute('data-cost-framed')).toBeNull();
    // Odds keep the pip vocabulary; price keeps the essence glyph.
    expect(odds.getAttribute('data-pip-tier')).toBeTruthy();
    expect(cost.getAttribute('data-pip-tier')).toBeNull();
  });

  it('names all three glyph vocabularies in the legend', () => {
    const phase = buildPhase();
    render(<NudgePhaseShell phase={phase} onCommit={() => {}} />);

    expect(NUDGE_GLYPH_LEGEND.length).toBe(3);
    // 2026-12-17 — Christian: explanations are hovers. The key is built, not drawn.
    if (!SCENE_KEYS_ON_SCREEN) {
      expect(screen.queryByTestId('nudge-glyph-legend')).toBeNull();
      return;
    }
    const legend = screen.getByTestId('nudge-glyph-legend');

    // THR-2061 (U6) — the legend is this hand's: its odds entry shows only the
    // pip shapes the hand's cards carry.
    const forHand = nudgeGlyphLegendForHand(phase.cards.map((c) => c.forecastDelta));
    expect(forHand.length).toBeGreaterThan(0);
    for (const entry of forHand) {
      const row = screen.getByTestId(`nudge-legend-${entry.id}`);
      expect(legend.contains(row)).toBe(true);
      expect(row.textContent).toContain(entry.label);
      // 2026-12-11 — the odds and setback entries draw a wedge, not a glyph.
      if (entry.id === 'price') expect(row.textContent).toContain(entry.glyph);
      else expect(row.querySelector('svg')).not.toBeNull();
    }
  });
});
