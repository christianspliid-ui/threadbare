// @vitest-environment jsdom
/**
 * The stakes sentence shows as two labelled rows, the aim and the risk, and the
 * title row says whose skill word it prints. A player asked for encounter data
 * that is easier to read before choosing (2026-12-06).
 */
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { EncounterStakesLine } from '../shells/EncounterStakesLine';
import {
  STAKES_AIM_LABEL,
  STAKES_RISK_LABEL,
  nudgeHeaderActorShortName,
} from '../../../../data/nudge-stage-content';
import type { EncounterStageStakesLineModel } from '../types';

function line(text: string): EncounterStageStakesLineModel {
  return { text, actorId: 'a1', actorName: 'Kael Thornweaver', leadSource: 'none', fallback: null };
}

describe('EncounterStakesLine — aim and risk', () => {
  it('splits the formula sentence into a labelled aim row and risk row', () => {
    const { getByTestId } = render(
      <EncounterStakesLine line={line('Choosing this road, Kael Thornweaver must ease the child — or send the father off.')} />,
    );
    const aim = getByTestId('encounter-stakes-aim').textContent ?? '';
    const risk = getByTestId('encounter-stakes-risk').textContent ?? '';
    expect(aim).toContain(STAKES_AIM_LABEL);
    expect(aim).toContain('Kael Thornweaver must ease the child');
    expect(risk).toContain(STAKES_RISK_LABEL);
    expect(risk).toContain('or send the father off.');
  });

  it('keeps the whole sentence for a reader that hears it', () => {
    const text = 'Kael Thornweaver must ease the child — or send the father off.';
    const { getByTestId } = render(<EncounterStakesLine line={line(text)} />);
    expect(getByTestId('encounter-stakes-line').getAttribute('aria-label')).toBe(text);
  });

  it('leaves a sentence without the seam as one line', () => {
    const { getByTestId, queryByTestId } = render(<EncounterStakesLine line={line('Kael Thornweaver waits at the gate.')} />);
    expect(queryByTestId('encounter-stakes-risk')).toBeNull();
    expect(getByTestId('encounter-stakes-line').textContent).toBe('Kael Thornweaver waits at the gate.');
  });
});

describe('nudgeHeaderActorShortName', () => {
  it('uses a given name, and keeps a role whole', () => {
    expect(nudgeHeaderActorShortName('Kael Thornweaver')).toBe('Kael');
    expect(nudgeHeaderActorShortName('the Father')).toBe('the Father');
    expect(nudgeHeaderActorShortName('The Star Pilgrim')).toBe('The Star Pilgrim');
    expect(nudgeHeaderActorShortName(undefined)).toBe('');
  });
});
