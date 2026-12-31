// @vitest-environment jsdom
/**
 * THR-2252 — the race on the Mandate block, the Mandate dialog and the Doom dialog:
 * the forecast takes the flavour line's slot, the dialogs name the one move, and the
 * Doom dialog drops its rate-blind Remaining row while the race is shown.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MandateBlock } from '../ascendant-bar/MandateBlock';
import { MandateDetail } from '../MandateDetail';
import { DoomClockDetail } from '../DoomClockDetail';
import type { MandateRowView, RaceLeverView, RaceView } from '../../../engine/views/subjects/godSheet';
import type { DoomClockDefinition, DoomClockState } from '../../../types/doomClock';
import type { MandateDefinition, MandateState } from '../../../types/mandate';
import { RACE_FORECAST_LINES, RACE_LEVER_STAY, raceChapterLeverRuns, racePlaceLeverRuns } from '../../../data/race-content';

const race: RaceView = { state: 'doom_first', sentence: RACE_FORECAST_LINES.doom_first, word: 'Doom lands first' };
const runs = raceChapterLeverRuns('Order', 'Kael Thornweaver');
const chapter: RaceLeverView = { kind: 'chapter', runs, line: runs.map(r => r.text).join(''), mortalId: 'kael', sphere: 'order' };
const stay: RaceLeverView = { kind: 'stay', line: RACE_LEVER_STAY, button: 'Stay it' };

const row = (r: RaceView | null): MandateRowView => ({
  name: 'M', flavorLine: 'A hunger for order.', boundCount: 1, fillLine: 'Rises when…', progress: 0.3, nearest: 0.3, stage: 'I',
  trend: 'steady', recentDeedLines: [], race: r, paths: [], lastGainLine: null,
});

const mandateDef = { id: 'm', name: 'Seat of Rule', description: 'A hunger for order.', type: 'graph_state', runtimeKind: 'sphere_growth', stages: [], checkpoints: [] } as unknown as MandateDefinition;
const mandateState = { mandateId: 'm', currentStage: 'setup', progress: 0.3, completed: false, failed: false } as unknown as MandateState;

const doomDef: DoomClockDefinition = {
  archetype: 'breach',
  totalTicks: 100,
  stages: [
    { stage: 1, name: 'Whispers', tickThreshold: 0.0, events: [] },
    { stage: 2, name: 'Signs', tickThreshold: 0.2, events: [] },
    { stage: 3, name: 'Tremors', tickThreshold: 0.4, events: [] },
    { stage: 4, name: 'Crisis', tickThreshold: 0.6, events: [] },
    { stage: 5, name: 'Culmination', tickThreshold: 0.8, events: [] },
  ],
};
const doomState: DoomClockState = {
  definitionArchetype: 'breach', currentTick: 25, totalTicks: 100, currentStage: 2, progress: 0.25,
  stageTransitions: [0, 20, 40, 60, 80], expired: false, tickModifier: 1.0,
  nextEscalationSeverityModifier: 0, counterOmens: 0, resolvedEvents: [],
};

const way = (over: Partial<MandateRowView['paths'][number]>): MandateRowView['paths'][number] => ({
  id: 'legend', name: 'Legend', counts: 'Stories.', rule: 'One for each story.', icon: 'way-legend', progress: 0.2,
  barFill: 0.2, reading: '3/15', needs: '12 more stories to win.', won: false, lead: false, gains: [], left: 12, ...over,
});

// 2026-12-27 — the opened block is the four ways to win. The forecast moved off the block's
// face into the hover of the way that leads, and the flavour line into the Mandate window.
describe('MandateBlock — the ways to win', () => {
  it('draws a line per way with its count, and no flavour or forecast sentence on its face', () => {
    const paths = [way({ lead: true }), way({ id: 'dominion', name: 'Dominion', icon: 'claim', reading: '1/12' })];
    render(<MandateBlock mandate={{ ...row(race), paths }} onOpen={() => {}} />);
    expect(screen.getByTestId('win-path-row-legend').textContent).toContain('3/15');
    expect(screen.getByTestId('win-path-row-dominion').textContent).toContain('1/12');
    expect(screen.getByTestId('win-path-row-legend').getAttribute('data-lead')).toBe('true');
    expect(screen.queryByText('A hunger for order.')).toBeNull();
    expect(screen.queryByText(RACE_FORECAST_LINES.doom_first)).toBeNull();
  });

  it('shows the last thing that moved a way', () => {
    render(<MandateBlock mandate={{ ...row(null), paths: [way({})], lastGainLine: 'Legend 3/15. Kael won The Errand.' }} onOpen={() => {}} />);
    expect(screen.getByTestId('mandate-last-gain').textContent).toBe('Legend 3/15. Kael won The Errand.');
  });
});

describe('THR-2252 — MandateDetail', () => {
  it('orders forecast, lever, then the flavour line', () => {
    const { baseElement } = render(
      <MandateDetail open onClose={() => {}} definition={mandateDef} state={mandateState} race={race} lever={chapter} />,
    );
    const text = baseElement.textContent ?? '';
    const f = text.indexOf(RACE_FORECAST_LINES.doom_first);
    const l = text.indexOf(chapter.line);
    const d = text.indexOf('A hunger for order.');
    expect(f).toBeGreaterThanOrEqual(0);
    expect(l).toBeGreaterThan(f);
    expect(d).toBeGreaterThan(l);
    expect(baseElement.querySelector('[data-tooltip-id="sphere.order"]')).toBeTruthy();
  });

  it('THR-2254 — shows the place lever with the place as a link and the sphere hover', () => {
    const placeRuns = racePlaceLeverRuns('Order', 'Ashford');
    const place: RaceLeverView = { kind: 'place', runs: placeRuns, line: placeRuns.map(r => r.text).join(''), placeId: 'shrine_a', sphere: 'order' };
    const { baseElement } = render(
      <MandateDetail open onClose={() => {}} definition={mandateDef} state={mandateState} race={race} lever={place} />,
    );
    const el = screen.getByTestId('race-lever');
    expect(el.getAttribute('data-lever-kind')).toBe('place');
    expect(el.textContent).toBe('Tend Ashford in Order to raise your Mandate.');
    expect(baseElement.querySelector('[data-tooltip-id="sphere.order"]')).toBeTruthy();
    expect(screen.getByText('Ashford')).toBeTruthy();
  });

  it('wires the Stay lever button to onStay', () => {
    const onStay = vi.fn();
    render(<MandateDetail open onClose={() => {}} definition={mandateDef} state={mandateState} race={race} lever={stay} onStay={onStay} />);
    fireEvent.click(screen.getByTestId('race-lever-stay-button'));
    expect(onStay).toHaveBeenCalledOnce();
  });

  it('draws no race block while hidden', () => {
    render(<MandateDetail open onClose={() => {}} definition={mandateDef} state={mandateState} />);
    expect(screen.queryByTestId('mandate-detail-race')).toBeNull();
  });
});

describe('THR-2252 — DoomClockDetail', () => {
  it('keeps the Remaining row while the race is hidden', () => {
    const { baseElement } = render(<DoomClockDetail open onClose={() => {}} definition={doomDef} state={doomState} />);
    expect(baseElement.textContent).toContain('Remaining');
  });

  it('shows the forecast and the chapter lever, and drops Remaining, while shown', () => {
    const { baseElement } = render(<DoomClockDetail open onClose={() => {}} definition={doomDef} state={doomState} race={race} lever={chapter} />);
    expect(baseElement.textContent).not.toContain('Remaining');
    expect(screen.getByTestId('race-forecast').textContent).toBe(RACE_FORECAST_LINES.doom_first);
    expect(screen.getByTestId('race-lever').getAttribute('data-lever-kind')).toBe('chapter');
  });

  it('shows no Stay lever of its own (THR-2240\'s answer covers Stay)', () => {
    render(<DoomClockDetail open onClose={() => {}} definition={doomDef} state={doomState} race={race} lever={stay} />);
    expect(screen.getByTestId('race-forecast')).toBeTruthy();
    expect(screen.queryByTestId('race-lever')).toBeNull();
  });
});
