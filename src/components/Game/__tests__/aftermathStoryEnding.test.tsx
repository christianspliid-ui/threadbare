// @vitest-environment jsdom
/**
 * A scene that ends a mortal's story says so as its headline and in a paragraph of its
 * own, not as one grey row under the ledger (agent players, round eleven).
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EncounterVeil } from '../EncounterVeil';
import { buildUnifiedEncounterStageModel } from '../encounter-stage/adapters/buildUnifiedEncounterStageModel';
import { UNIFIED_ACTION_TEMPLATES } from '../../../data/unified-action-templates';
import { WorldGraph } from '../../../engine/graph';
import { STORY_ENDING_KEPT_LINE, STORY_ENDING_ROW_ID, STORY_ENDING_VERDICTS } from '../../../engine/lossWear';
import type { EncounterNotification } from '../../../types/encounterVisibility';
import type { EncounterAftermathChange, UnifiedAction, UnifiedActionTemplate } from '../../../types/unifiedAction';

vi.mock('../../../services/narration/useNarration', () => ({
  useNarration: () => ({
    enabled: false, status: 'idle' as const, backendType: null, loadProgress: 0,
    error: null, isSpeaking: false, isLoading: false, isAvailable: false,
    init: vi.fn(), initWorker: vi.fn(), speak: vi.fn(), speakSections: vi.fn(),
    stop: vi.fn(), narrateChronicle: vi.fn(),
  }),
}));

const AGENT_ID = 'agent.ending_probe';
const AGENT_NAME = 'Kael Thornweaver';
const ENDING_LINE = 'Kael Thornweaver had lost too often. Market Row was the last of it.';

const SLICE: UnifiedActionTemplate = (() => {
  const t = UNIFIED_ACTION_TEMPLATES.find((x) => x.id === 'encounter.slice.swindled_family');
  if (!t) throw new Error('encounter.slice.swindled_family is not in the shipped catalog');
  return t;
})();

function renderEnded(withEnding: boolean) {
  const graph = new WorldGraph();
  graph.addNode({ id: AGENT_ID, type: 'actor', name: AGENT_NAME, properties: { actorType: 'individual' } });
  graph.addNode({ id: 'loc.market_row', type: 'location', name: 'Market Row', properties: {} });
  const endingRow = {
    id: STORY_ENDING_ROW_ID, kind: 'state', label: 'Story ended', detail: ENDING_LINE,
    direction: 'loss', storyWeight: 'beat', storyEnding: 'grief',
  } as unknown as EncounterAftermathChange;
  const activeAction = {
    actionId: 'ua_ending_0', actorId: AGENT_ID, templateId: SLICE.id, targetId: 'loc.market_row', scale: SLICE.scale,
    source: 'agent', startTick: 1, currentStep: 0, stepProgress: 0, stepDuration: 2, resolved: true, outcome: 'failure', stepOutcomes: [],
    aftermathSummary: {
      encounterId: SLICE.id, outcome: 'failure',
      overview: 'Kael Thornweaver lost The Swindled Family.', causeLine: 'Kael Thornweaver lost The Swindled Family.',
      changes: withEnding ? [endingRow] : [],
    },
  } as unknown as UnifiedAction;
  const notification: EncounterNotification = {
    id: 'notif_ending', agentId: AGENT_ID, agentName: AGENT_NAME, courtPosition: 'the_first',
    encounterId: SLICE.id, encounterName: SLICE.name, prose: 'They are still standing where the coin changed hands.',
    choices: [], createdTick: 1, autoResolveTick: null, viewed: false, resolved: true,
  };
  const model = buildUnifiedEncounterStageModel({
    template: SLICE, activeAction, notification, agentName: AGENT_NAME, threadTier: 'strong', graph, essence: 12,
  });
  render(
    <EncounterVeil
      open model={model} threadTier="strong" essence={12} tick={10} autoResolveTick={null}
      onIntervene={vi.fn()} onBoost={vi.fn()} onPeek={vi.fn()} onDisregard={vi.fn()}
      onAcknowledgeAftermath={vi.fn()} onAftermathReaction={vi.fn()} onCommitNudges={vi.fn()}
    />,
  );
  return model;
}

describe('a mortal\'s end is the scene\'s headline', () => {
  it('names how the story ended in the verdict and gives it a paragraph of its own', () => {
    const model = renderEnded(true);
    expect(model.aftermath?.verdict).toEqual({ word: STORY_ENDING_VERDICTS.grief, tone: 'loss' });
    expect(model.aftermath?.storyEnding).toEqual({ line: ENDING_LINE, kept: STORY_ENDING_KEPT_LINE });
    expect(screen.getByTestId('aftermath-verdict').textContent).toBe(STORY_ENDING_VERDICTS.grief);
    const block = screen.getByTestId('aftermath-story-ending');
    expect(block.textContent).toContain(ENDING_LINE);
    expect(block.textContent).toContain(STORY_ENDING_KEPT_LINE);
    // Said once: the line is not also a row in the ledger.
    expect(document.body.textContent?.split(ENDING_LINE).length).toBe(2);
  });

  it('an ordinary loss has no ending block', () => {
    const model = renderEnded(false);
    expect(model.aftermath?.storyEnding).toBeUndefined();
    expect(screen.queryByTestId('aftermath-story-ending')).toBeNull();
  });
});
