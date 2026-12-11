// @vitest-environment jsdom
/**
 * 2026-12-10 — a Mandate lost by a hair earns an honour on the ending screen (Spliid:
 * "should probably get an achievement"), and it is kept across games.
 */
import { beforeEach, describe, it, expect } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { AgeTwilightScreen } from '../AgeTwilightScreen';
import { initializeGameStateFromIdentity, devSeedTheFirst, DEV_ASCENDANT_IDENTITY } from '../../../engine/gameInit';
import { computeHarvest, startTwilight } from '../../../engine/cycleEnd';
import { buildTwilightBeats } from '../../../engine/twilight';
import { HONOUR_STORE_KEY, HONOUR_WORDS } from '../../../data/honours-content';
import type { GameState } from '../../../types/gameState';

function nearMiss(tick: number): GameState {
  const state = initializeGameStateFromIdentity(DEV_ASCENDANT_IDENTITY, 42, undefined, 'small').state;
  devSeedTheFirst(state);
  const def = state.mandateDefinition ?? ({ id: 'mandate.test' } as NonNullable<GameState['mandateDefinition']>);
  const base = state.mandateState ?? ({ mandateId: def.id, currentStage: 'growth', progress: 0, failed: false } as unknown as NonNullable<GameState['mandateState']>);
  return { ...state, tick, mandateState: { ...base, completed: false, progress: 0.97 } as NonNullable<GameState['mandateState']> };
}

function renderFor(state: GameState) {
  const twilight = startTwilight(state);
  const beats = buildTwilightBeats(twilight, computeHarvest(twilight), twilight.cycle);
  render(<AgeTwilightScreen beats={beats} gameState={twilight} primarySphere="order" remembered onContinue={() => undefined} />);
}

describe('AgeTwilightScreen — honours', () => {
  beforeEach(() => { localStorage.removeItem(HONOUR_STORE_KEY); cleanup(); });

  it('a doom ending with the Mandate all but won shows By a Hair, first time, then counts it', () => {
    renderFor(nearMiss(500));
    const honour = screen.getByTestId('age-twilight-honour');
    expect(honour.getAttribute('data-honour')).toBe('by_a_hair');
    expect(honour.textContent).toContain('By a Hair');
    expect(honour.textContent).toContain(HONOUR_WORDS.firstTime);
    cleanup();
    renderFor(nearMiss(600));
    expect(screen.getByTestId('age-twilight-honour').textContent).toContain(HONOUR_WORDS.timesEarned(2));
  });
});
