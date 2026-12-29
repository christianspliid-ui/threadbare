/**
 * Contract tests for the Ascendant Bar's Covenants readout (THR-613 Slice 4, §5.A).
 *
 * The invariants that matter: only the god's own active controls are listed, a target
 * resolves to its node name (falling back to the hex), the upkeep line is prose-first
 * (never a raw float), a contested control is flagged, and a control the player has
 * already queued for release leaves the panel immediately (optimistic).
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../../../../engine/graph';
import { selectCovenantRows } from '../selectors';
import { COVENANT_UPKEEP_COPY, COVENANT_SOURCE_COPY } from '../../../../data/ascendant-bar-content';
import type { EssenceSource } from '../../../../types/essenceSource';
import type { GameState } from '../../../../types/gameState';
import type { ControlEffect } from '../../../../types/controlEffect';

function makeEffect(overrides: Partial<ControlEffect> = {}): ControlEffect {
  return {
    effectId: 'cov_1',
    templateId: 'tpl_hold',
    ownerId: 'asc-1',
    targetHexCol: 4,
    targetHexRow: 6,
    establishedTick: 3,
    ritualEssenceInvested: 2,
    perTickCost: { force: 0.5 },
    perTickMutations: [],
    perTickGraphOps: [],
    active: true,
    ticksActive: 5,
    narrativeTemplates: {
      established: 'Established.',
      active: 'Your will presses on the fortress gates.',
      lapsed: 'Lapsed.',
    },
    ...overrides,
  };
}

function covState(opts: {
  controlEffects?: ControlEffect[];
  pendingControlReleases?: string[];
  targetNodes?: Array<{ id: string; name: string }>;
}): GameState {
  const graph = new WorldGraph();
  for (const n of opts.targetNodes ?? []) {
    graph.addNode({ id: n.id, type: 'location', name: n.name, properties: {} });
  }
  return {
    tick: 10,
    seed: 42,
    ascendantId: 'asc-1',
    graph,
    controlEffects: opts.controlEffects ?? [],
    pendingControlReleases: opts.pendingControlReleases,
  } as unknown as GameState;
}

describe('selectCovenantRows', () => {
  it('lists the god\'s active controls with the ongoing prose as the title', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [makeEffect()] }));
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('Your will presses on the fortress gates.');
    expect(rows[0].effectId).toBe('cov_1');
  });

  it('resolves the target to its node name when present', () => {
    const rows = selectCovenantRows(
      covState({
        controlEffects: [makeEffect({ targetNodeId: 'loc-9' })],
        targetNodes: [{ id: 'loc-9', name: 'Ironhold Keep' }],
      }),
    );
    expect(rows[0].target).toBe('Ironhold Keep');
  });

  // THR-1876: the fallback is the land naming rule, never raw coordinates (Law 14). With no
  // tile and no place on the hex the rule's last arm reads the terrain word.
  it("falls back to the land's name when the target node is missing (fail-soft)", () => {
    const rows = selectCovenantRows(
      covState({ controlEffects: [makeEffect({ targetNodeId: 'gone', targetHexCol: 4, targetHexRow: 6 })] }),
    );
    expect(rows[0].target).toBe('Open wilds');
  });

  it('reads the upkeep as a cost phrase when the control drains essence', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [makeEffect({ perTickCost: { force: 0.5 } })] }));
    expect(rows[0].upkeepLine).toBe(COVENANT_UPKEEP_COPY.cost);
  });

  it('reads the upkeep as income when it net-generates and has no cost', () => {
    const rows = selectCovenantRows(
      covState({ controlEffects: [makeEffect({ perTickCost: {}, perTickIncome: { energy: 0.8 } })] }),
    );
    expect(rows[0].upkeepLine).toBe(COVENANT_UPKEEP_COPY.income);
  });

  it('reads the upkeep as self-sustaining when there is no cost or income', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [makeEffect({ perTickCost: {} })] }));
    expect(rows[0].upkeepLine).toBe(COVENANT_UPKEEP_COPY.free);
  });

  it('flags a contested control (a contestation encounter is live)', () => {
    const rows = selectCovenantRows(
      covState({ controlEffects: [makeEffect({ encounterNodeId: 'enc-1' })] }),
    );
    expect(rows[0].contested).toBe(true);
  });

  it('excludes inactive controls', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [makeEffect({ active: false })] }));
    expect(rows).toHaveLength(0);
  });

  it('excludes controls owned by someone other than the ascendant', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [makeEffect({ ownerId: 'rival-1' })] }));
    expect(rows).toHaveLength(0);
  });

  it('hides a control already queued for release (optimistic)', () => {
    const rows = selectCovenantRows(
      covState({
        controlEffects: [makeEffect({ effectId: 'cov_1' })],
        pendingControlReleases: ['cov_1'],
      }),
    );
    expect(rows).toHaveLength(0);
  });

  it('returns [] when the god holds no controls', () => {
    const rows = selectCovenantRows(covState({ controlEffects: [] }));
    expect(rows).toEqual([]);
  });
});

// THR-1747: controlled essence sources join the Covenants list, after the controls,
// with their upkeep in words and no Release control.
describe('selectCovenantRows — essence sources (THR-1747)', () => {
  function withSource(src: Partial<EssenceSource>, controls = true): GameState {
    const state = covState({ controlEffects: [makeEffect()] });
    const bag: EssenceSource = { kind: 'shrine', sanctity: 0, tier: 'dormant', ...src };
    state.graph.addNode({ id: 'asc-1', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
    state.graph.addNode({ id: 'loc.spring', type: 'location', name: 'Thornwick Spring', properties: { essenceSource: bag } });
    if (controls) {
      state.graph.addEdge({ id: 'e.c', source: 'asc-1', target: 'loc.spring', type: 'controls', properties: {} });
    }
    return state;
  }

  it('lists a held source after the controls, unreleasable, with the paid upkeep line', () => {
    const rows = selectCovenantRows(withSource({}));
    expect(rows).toHaveLength(2);
    expect(rows[0].kind).toBe('control');
    expect(rows[0].releasable).toBe(true);
    const src = rows[1];
    expect(src.kind).toBe('source');
    expect(src.releasable).toBe(false);
    expect(src.effectId).toBe('source-loc.spring');
    expect(src.title).toBe(COVENANT_SOURCE_COPY.titleDormant);
    expect(src.target).toBe('Thornwick Spring');
    expect(src.upkeepLine).toBe(COVENANT_SOURCE_COPY.upkeepPaidSum.replace('{cost}', '1.8'));
    // The row gives the sum the charge takes (CLAUDE.md, Symbols over words, replaced the old no-numerals law).
    expect(src.upkeepLine).toContain('1.8 essence a day');
  });

  it('a flowering source reads as in flower; an unpaid one says so', () => {
    const rows = selectCovenantRows(withSource({ tier: 'flowering', upkeepCurrent: false }));
    expect(rows[1].title).toBe(COVENANT_SOURCE_COPY.titleFlowering);
    expect(rows[1].upkeepLine).toBe(COVENANT_SOURCE_COPY.upkeepUnpaid);
  });

  it('a desecrated source is listed with the line that says it costs nothing', () => {
    const rows = selectCovenantRows(withSource({ tier: 'desecrated', desecrated: true }));
    expect(rows[1].upkeepLine).toBe(COVENANT_SOURCE_COPY.upkeepDesecrated);
  });

  it('the home seat is not listed as a wellspring', () => {
    const state = withSource({});
    state.graph.getNode('asc-1')!.properties.homeSeatLocationId = 'loc.spring';
    expect(selectCovenantRows(state)).toHaveLength(1);
  });

  it('a contested source is flagged', () => {
    expect(selectCovenantRows(withSource({ contestedBy: 'rival-1' }))[1].contested).toBe(true);
  });

  it('a source the god does not control is not listed', () => {
    expect(selectCovenantRows(withSource({}, false))).toHaveLength(1);
  });
});
