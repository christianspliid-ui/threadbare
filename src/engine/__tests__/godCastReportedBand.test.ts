import { describe, expect, it } from 'vitest';
import { reportedBand, withResolvedAftermathSummary } from '../unifiedActionResolution';
import { WorldGraph } from '../graph';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction } from '../../types/unifiedAction';

/** Agent round 15: "The Unnamed won First Devotion, at a price" named no price. */
describe('the band an ending line is written in', () => {
  const state = { ascendantId: 'god' };

  it("reads a god's own cast at a price as won", () => {
    expect(reportedBand(state, 'god', 'success_at_cost')).toBe('success');
  });

  it("leaves a mortal's story and every other band as they are", () => {
    expect(reportedBand(state, 'kael', 'success_at_cost')).toBe('success_at_cost');
    expect(reportedBand(state, 'god', 'failure')).toBe('failure');
    expect(reportedBand(state, 'god', 'critical_success')).toBe('critical_success');
  });
});

/** Agent round 26: the notice still said it, because it reads the ending's overview, not the Chronicle's line. */
describe("the overview of a god's own cast at a price", () => {
  const overviewFor = (actorId: string): string => {
    const graph = new WorldGraph();
    for (const id of ['god', 'kael']) graph.addNode({ id, type: 'actor', name: id === 'god' ? 'Veshkar' : 'Kael', properties: {} });
    const state = { graph, ascendantId: 'god', tick: 9, seed: 1 } as unknown as GameState;
    const template = getUnifiedTemplateById('loc.consecrate_source')!;
    const action = {
      actionId: 'ua', actorId, templateId: template.id, targetId: 'x', scale: 'local', source: 'player',
      startTick: 1, currentStep: 0, stepProgress: 1, stepDuration: 1, resolved: true,
      outcome: 'success_at_cost', stepOutcomes: ['success_at_cost'],
    } as UnifiedAction;
    return withResolvedAftermathSummary(action, { ...action, resolved: false }, template, graph.getNode(actorId)!.name, undefined,
      'First Devotion', { state, tick: 9 }).aftermathSummary!.overview;
  };

  it('reads as won for the god, and keeps the price for a mortal', () => {
    expect(overviewFor('god')).toMatch(/^Veshkar won First Devotion\./);
    expect(overviewFor('kael')).toMatch(/^Kael won First Devotion, at a price\./);
  });
});
